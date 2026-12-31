"""No network, no account access and no provider calls."""
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent / 'companion'))
from clients import CATALOG, MODELS, resolve
from server import Sessions, selections


class Inline:
    def __init__(self, target, daemon):
        self.start = target


class ControlTests(unittest.TestCase):
    def setUp(self):
        self.sessions = Sessions()
        self.s = self.sessions.data[self.sessions.pair('claude')]
        thread = patch('server.Thread', Inline)
        thread.start()
        self.addCleanup(thread.stop)

    def test_auto_and_provider_boundaries(self):
        for provider in CATALOG:
            self.assertEqual(resolve(provider, dict(model='auto', effort='auto')), (MODELS[provider], None))
        for bad in [None, {'codex': None}, {'claude': dict(model='auto', effort='ultra')},
                    {'codex': dict(model='sonnet', effort='high')},
                    {'antigravity': dict(model='gemini-4-carbon', effort='xhigh')},
                    {'claude': dict(model='auto', effort='auto', flag='--version')}]:
            with self.assertRaises(ValueError):
                selections(dict(choices=bad), MODELS)
        with self.assertRaises(ValueError):
            selections(dict(choices={'codex':dict(model='auto', effort='low')}), {'claude'})

    def test_incomplete_rounds_cannot_retry(self):
        for seq, prompt_part in enumerate(['独立回答', '下面是原问题'], 1):
            def fail(paths, name, prompt):
                if prompt.startswith(prompt_part):
                    raise TimeoutError()
                return 'ok'
            with patch('server.call_subscription', side_effect=fail) as model:
                self.sessions.start(self.s, seq, 'private', {})
                self.assertTrue(self.s['job']['failed'])
                self.assertNotIn('canRetry', self.s['job'])
                with self.assertRaises(ValueError):
                    self.sessions.start(self.s, seq+1, None, {}, retry=True)
                self.assertEqual(model.call_count, 3*seq)

    def test_repeated_failure_replacement_and_disconnect(self):
        def fail(paths, name, prompt):
            if prompt.startswith('综合'):
                raise TimeoutError()
            return name
        with patch('server.call_subscription', side_effect=fail) as model:
            self.sessions.start(self.s, 1, 'private', {}, 'private')
            self.assertNotIn('private', str(self.s['job']))
            self.sessions.start(self.s, 2, None, {}, retry=True)
            self.assertEqual(model.call_count, 8)
            self.assertEqual(model.call_args_list[-1], model.call_args_list[-2])
            self.assertEqual(model.call_args[0][1], 'claude')
            with self.assertRaises(ValueError):
                self.sessions.start(self.s, 2, None, {}, retry=True)
            self.sessions.extract(self.s, 3, 'other', {})
            self.assertNotIn('retry', self.s)
            with self.assertRaises(ValueError):
                self.sessions.start(self.s, 4, None, {}, retry=True)
            self.sessions.start(self.s, 4, 'question', {})
            self.sessions.data.clear()
            with self.assertRaises(ValueError):
                self.sessions.start(self.s, 5, None, {}, retry=True)
            self.assertEqual(model.call_count, 16)
