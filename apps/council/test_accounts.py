import json
import subprocess
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).parent / 'companion'))
import accounts
from server import Sessions


class ConnectionTests(unittest.TestCase):
    def test_all_auth_methods_fail_closed(self):
        def state(name, output, code=0):
            with patch('subprocess.run', return_value=subprocess.CompletedProcess([],code,output.encode(),b'')):
                return accounts.check(name, 'fake')
        self.assertEqual(accounts.check('codex', None), 'missing')
        self.assertEqual(state('codex', 'Logged in using an API key'), 'unsupported')
        self.assertEqual(state('codex', 'Logged in using ChatGPT'), 'ready')
        self.assertEqual(state('antigravity', 'Signed in as test (Google OAuth).'), 'ready')
        self.assertEqual(state('antigravity', 'Google Cloud (Google OAuth)'), 'unsupported')
        self.assertEqual(state('antigravity', 'no credentials', 1), 'signedOut')
        self.assertEqual(state('claude', 'bad json'), 'unknown')
        for method in ['api_key', 'console', 'claude.ai']:
            profile = dict(loggedIn=True, authMethod=method, apiProvider='firstParty', subscriptionType='pro')
            self.assertEqual(state('claude', json.dumps(profile)), 'ready' if method=='claude.ai' else 'unsupported')
        with patch('subprocess.run', side_effect=subprocess.TimeoutExpired('fake', 1)):
            self.assertEqual(accounts.check('codex','fake'),'unknown')

    def test_no_ambient_api_keys_or_user_supplied_login_arguments(self):
        with patch.dict('os.environ', {'ANTHROPIC_API_KEY':'x', 'OPENAI_API_KEY':'x', 'GEMINI_API_KEY':'x'}):
            for name in accounts.LOGIN:
                with patch('subprocess.run', return_value=subprocess.CompletedProcess([],0)) as proc:
                    self.assertTrue(accounts.sign_in(name,'client'))
                    self.assertEqual(proc.call_args.args[0], ['client',*accounts.LOGIN[name]])
                    self.assertFalse(any('API_KEY' in k for k in proc.call_args.kwargs['env']))

    def test_active_session_is_never_evicted(self):
        sessions=Sessions()
        key=sessions.pair('codex')
        session=sessions.data[key]
        session['job']={'done': False}
        for _ in range(10):
            sessions.pair('claude')
        self.assertIn(key, sessions.data)
        self.assertEqual(len(sessions.data),8)
        with self.assertRaises(ValueError):
            sessions.start(session,1,'question',{})

    def test_one_extraction_consumes_sequence_and_leaves_no_text_in_status(self):
        sessions = Sessions()
        s = sessions.data[sessions.pair('claude')]
        with patch('server.call_subscription',return_value='private response') as model:
            self.assertEqual(sessions.extract(s,1,'private input',{}),'private response')
            with self.assertRaises(ValueError):
                sessions.extract(s,1,'private input',{})
            model.assert_called_once_with({},'claude','private input')
        self.assertNotIn('private',str(s))
        self.assertFalse(sessions.busy())
        with patch('server.call_subscription',side_effect=TimeoutError('private input')) as model:
            with self.assertRaisesRegex(ValueError,'未自动重试'):
                sessions.extract(s,2,'private input',{})
            self.assertEqual(model.call_count,1)
        self.assertFalse(sessions.busy())
        self.assertEqual(s['seq'],2)
