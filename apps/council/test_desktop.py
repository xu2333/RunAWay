"""No network, native UI, account or vendor software needed."""
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent/'companion/desktop'))
import check_release
import provision


class DesktopTests(unittest.TestCase):
    def test_empty_mac_no_files_created_or_install_processes(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)/'missing'
            with patch.object(provision, 'candidates', return_value=[root/'absent']), \
                    patch.object(provision.subprocess, 'run') as proc:
                paths = provision.prepare(root, lambda _: None)
            self.assertEqual(paths, dict(codex=None, claude=None, antigravity=None))
            self.assertFalse(root.exists())
            proc.assert_not_called()

    def test_symlink_resolved_and_verified_before_cache_fallback(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            binary, link, cached = root/'native', root/'link', root/'cached'
            binary.touch()
            link.symlink_to(binary)
            cached.touch()
            with patch.object(provision, 'candidates', return_value=[link, cached]), \
                    patch.object(provision, 'verify', side_effect=lambda path, c: c.filename=='codex' or
                                 (path==cached and c.filename=='agy')) as check:
                paths = provision.prepare(root, lambda _: None)
            self.assertEqual(paths, dict(codex=str(binary), claude=None, antigravity=str(cached)))
            self.assertEqual(check.call_args_list[0].args, (binary, provision.CLIENTS['codex']))

    def test_only_apple_signature_check_runs(self):
        with tempfile.TemporaryDirectory() as tmp:
            executable = Path(tmp)/'claude'
            executable.touch(mode=0o700)
            with patch.object(provision.subprocess,'run') as proc:
                proc.return_value.returncode = 1
                self.assertFalse(provision.verify(executable, provision.CLIENTS['claude']))
                self.assertEqual(proc.call_args.args[0][0], '/usr/bin/codesign')
                self.assertIn('com.anthropic.claude-code', proc.call_args.args[0][-2])

    def test_preview_is_never_a_public_installer(self):
        with self.assertRaises(ValueError):
            check_release.check(Path('LOCAL-ONLY-arm64.zip'))
