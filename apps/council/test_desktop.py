"""No network, native UI, account or vendor software needed."""
from dataclasses import replace
import hashlib
import io
from pathlib import Path
import sys
import tarfile
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent/'companion/desktop'))
import check_release
import provision


class DesktopTests(unittest.TestCase):
    def test_manifest(self):
        for cpu in ('arm64', 'x86_64'):
            clients = provision.manifest(cpu)
            self.assertEqual(set(clients), {'codex', 'claude', 'antigravity'})
            self.assertEqual(len({c.team for c in clients.values()}), 3)
            for c in clients.values():
                self.assertTrue(c.url.startswith('https://'))
                self.assertIn(len(bytes.fromhex(c.digest)), (32, 64))
        with self.assertRaises(ValueError):
            provision.manifest('other')

    def test_digest_and_vendor_checked_before_install_and_cache_rechecked(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            digest = hashlib.sha256(b'fixture').hexdigest()
            client = replace(provision.manifest('arm64')['claude'], digest=digest)
            target = provision.location(root, client)
            target.parent.mkdir()
            target.write_bytes(b'old')
            with patch.object(provision, 'manifest', return_value={'claude': client}), \
                    patch.object(provision, 'verify', return_value=False) as check, \
                    patch.object(provision, 'download', side_effect=lambda _, p: p.write_bytes(b'bad')) as fetch:
                with self.assertRaisesRegex(ValueError, 'Checksum'):
                    provision.prepare(root, lambda _: None)
                self.assertEqual(target.read_bytes(), b'old')
                fetch.side_effect = lambda _, p: p.write_bytes(b'fixture')
                with self.assertRaisesRegex(ValueError, 'signature'):
                    provision.prepare(root, lambda _: None)
                self.assertEqual(target.read_bytes(), b'old')
                check.side_effect = lambda p, _: p.read_bytes() == b'fixture'
                for _ in range(2):
                    self.assertEqual(provision.prepare(root, lambda _: None), {'claude': str(target)})
                self.assertEqual(fetch.call_count, 3)
                self.assertEqual(target.stat().st_mode & 0o777, 0o700)

    def test_archive_copies_only_the_expected_regular_file(self):
        with tempfile.TemporaryDirectory() as tmp:
            source, target = Path(tmp)/'archive', Path(tmp)/'bin'
            client = provision.manifest('arm64')['antigravity']
            for link in (True, False):
                with tarfile.open(source, 'w:gz') as archive:
                    entry = tarfile.TarInfo(client.member)
                    if link:
                        entry.type = tarfile.SYMTYPE
                        entry.linkname = 'other'
                    else:
                        entry.size = 3
                    archive.addfile(entry, io.BytesIO(b'bin'))
                    archive.addfile(tarfile.TarInfo('other'))
                pinned = replace(client, digest=hashlib.sha512(source.read_bytes()).hexdigest())
                if link:
                    with self.assertRaises(ValueError):
                        provision.unpack(source, target, pinned)
                else:
                    provision.unpack(source, target, pinned)
            self.assertEqual(target.read_bytes(), b'bin')
            self.assertFalse((Path(tmp)/'other').exists())

    def test_preview_is_never_a_public_installer(self):
        with self.assertRaises(ValueError):
            check_release.check(Path('LOCAL-ONLY-arm64.zip'))


if __name__ == '__main__':
    unittest.main()
