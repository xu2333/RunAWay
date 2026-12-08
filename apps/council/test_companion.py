import sys
import unittest
from pathlib import Path
from unittest.mock import Mock

sys.path.insert(0, str(Path(__file__).resolve().parent / "companion"))
from debate import run


class DebateTests(unittest.TestCase):
    def test_failed_initial_round_stops_later_calls(self):
        invoke = Mock(side_effect=ValueError("offline"))
        update = Mock()
        with self.assertRaisesRegex(RuntimeError, "未能返回"):
            run("Question", "claude", invoke, update)
        self.assertEqual(invoke.call_count, 3)
        self.assertEqual(update.call_count, 1)

    def test_malformed_conclusion_preserves_full_reply_and_flags_format(self):
        bad = '["应当做。再做一次。","这是依据。","这是取舍。"]'
        stages = []
        def invoke(provider, prompt):
            return bad if '"replies":' in prompt else provider
        run("Question", "antigravity", invoke, lambda title, **data: stages.append((title, data)))
        self.assertIn("未按三句", stages[-1][0])
        self.assertEqual(stages[-1][1]["conclusion"], [bad])
