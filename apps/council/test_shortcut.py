"""Check the connector that ships in the site's Shortcuts path without invoking a provider."""
import http.client
import json
from pathlib import Path
import plistlib
import subprocess
import sys
import tempfile
import threading
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT/'companion'))
sys.path.insert(0, str(ROOT/'companion/mac'))
import shortcut
import server


class ShortcutTests(unittest.TestCase):
    def test_package_and_shortcut_are_bound(self):
        with tempfile.TemporaryDirectory() as tmp:
            package = Path(tmp)/'connector.pyz'
            subprocess.run([sys.executable, str(ROOT/'companion/build.py'), str(package)], check=True)
            self.assertTrue(shortcut.build(package).startswith(b'AEA1'))
            data = plistlib.loads(shortcut.workflow(shortcut.sha256(package.read_bytes()).hexdigest()))
            actions = data['WFWorkflowActions']
            self.assertEqual(len(actions), 1)
            params = actions[0]['WFWorkflowActionParameters']
            self.assertEqual(params['Shell'], '/bin/zsh')
            script = params['Script']
            self.assertLess(script.index('shasum'), script.index('python3 -I'))
            self.assertIn('https://zichengxu.com/runaway-debate.pyz?v=', script)
            package.write_bytes(package.read_bytes()+b'x')
            with self.assertRaises(ValueError):
                shortcut.build(package)

    def test_shortcut_waits_for_consent_and_stops_after_last_disconnect(self):
        created = threading.Event()
        original = server.serve
        listener = []
        def serve(sessions):
            http = original(sessions)
            listener.append(http)
            created.set()
            return http
        with patch.object(server, 'serve', serve), patch.object(server, 'PORT', 0), \
                patch.object(server.accounts, 'clients') as clients, patch.object(sys, 'argv', ['connector','--shortcut']):
            worker = threading.Thread(target=server.main, daemon=True)
            worker.start()
            self.assertTrue(created.wait(5))
            def post(path, body, origin=server.SITE, key=''):
                conn = http.client.HTTPConnection(*listener[0].server_address, timeout=4)
                conn.request('POST', path, json.dumps(body), {'Origin':origin, 'Host':server.HOST,
                             'Content-Type':'application/json', 'Authorization':'Bearer '+key})
                response = conn.getresponse()
                result = response.status, json.loads(response.read())
                conn.close()
                return result
            self.assertEqual(post('/v2/ready', {}), (200, {'ready':True}))
            self.assertEqual(post('/v2/ready', {}, 'https://example.org')[0], 403)
            self.assertEqual(post('/v2/accounts', {})[0], 403)
            a, b = [post('/pair', {'secretary':'codex','includedOnly':True}, server.LOCAL)[1]['token'] for _ in range(2)]
            self.assertEqual(post('/v2/disconnect', {}, key=a)[0], 200)
            self.assertEqual(post('/v2/status', {}, key=b)[0], 200)
            self.assertEqual(post('/v2/disconnect', {}, key=b)[0], 200)
            worker.join(4)
            self.assertFalse(worker.is_alive())
            clients.assert_not_called()


if __name__ == '__main__':
    unittest.main()
