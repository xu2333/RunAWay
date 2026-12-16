import io
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import zipfile

from scripts import privacy_gate as gate


class PublicationTests(unittest.TestCase):
    def test_sensitive_inputs_and_nested_archives(self):
        with tempfile.TemporaryDirectory() as tmp:
            scan = gate.Scan(Path(tmp))
            for name, data in [
                    ('profile', b'contact@' + b'private.invalid'),
                    ('notes', b'/Us' + b'ers/person/docs'),
                    ('win', b'C:' + b'\\Users\\person\\docs'),
                    ('key', b'-----BEGIN OPENSSH ' + b'PRIVATE KEY-----'),
                    ('code', b'sk-' + b'x' * 48),
                    ('data', b'{"session_' + b'id":"fictional123"}'),
                    ('runs/session.txt', b'private'),
                    ('hidden.private.json', b'{}')]:
                before = len(scan.flags)
                for filename in ('inside.zip', 'release.pyz'):
                    buf = io.BytesIO()
                    with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as z:
                        z.writestr(name, data)
                    name, data = filename, buf.getvalue()
                scan.add(name, data)
                self.assertGreater(len(scan.flags), before)
            with self.assertRaises(ValueError):
                scan.add('damaged.zip', b'not a zip')

    def test_block_removed_secret_and_private_commit_identity_without_echo(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            def git(*args):
                return subprocess.check_output(['git', *args], cwd=root, stderr=subprocess.PIPE).decode().strip()
            git('init', '-q')
            git('config', 'user.name', 'Demo')
            email = 'author@' + 'private.invalid'
            git('config', 'user.email', email)
            sentinel = 'sk-' + 'x' * 48
            p = root / 'note.txt'
            p.write_text(sentinel)
            git('add', 'note.txt')
            git('commit', '-qm', 'temporary')
            p.write_text('clean')
            git('commit', '-qam', 'final')
            head = git('rev-parse', 'HEAD')
            # A deterministic scanner fixture isolates the built-in checks.
            helper = root / 'scanner'
            helper.write_text('#!/bin/sh\nprintf "[]" > findings.json\n')
            helper.chmod(0o700)
            cmd = [sys.executable, '-I', gate.__file__, '--gitleaks', str(helper)]
            def run(*args):
                return subprocess.run(cmd+list(args), cwd=root, capture_output=True, text=True,
                                      input='HEAD '+head+' refs/heads/test '+'0'*40+'\n')
            clean = run('--tree', 'HEAD')
            self.assertEqual(clean.returncode, 0, clean.stderr)
            result = run('--pre-push', 'origin')
            self.assertEqual(result.returncode, 1)
            for reason in ('credential', 'personal email'):
                self.assertIn(reason, result.stderr)
            self.assertNotIn(sentinel, result.stderr)
            self.assertNotIn(email, result.stderr)
            helper.unlink()
            self.assertEqual(run('--tree', 'HEAD').returncode, 2)
