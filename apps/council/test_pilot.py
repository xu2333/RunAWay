import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import pilot
import serve


class CouncilTests(unittest.TestCase):
    def test_roles_and_frozen_data_boundaries(self):
        original = pilot.secretary_input()
        advisor = pilot.adviser_input()
        self.assertIn(pilot.CASE["card"], original)
        self.assertNotIn(pilot.CASE["card"], advisor)
        self.assertIn(pilot.CASE["question"], original)
        self.assertIn(pilot.CASE["question"], advisor)
        calls = []
        def respond(provider, prompt):
            calls.append((provider, prompt))
            if provider != "codex":
                self.assertEqual(prompt, advisor)
                return "顾问原答\n" + provider
            return "仅直接秘书看见的答复" if prompt == original else "新结论。"
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp) / "execution"
            pilot.compare(folder, respond)
            self.assertEqual(len(calls), 4)
            self.assertEqual(calls[-1], ("codex", pilot.synthesize_input(["顾问原答\nclaude", "顾问原答\nantigravity"])))
            self.assertTrue(calls[-1][1].startswith(original))
            self.assertNotIn("仅直接秘书看见的答复", calls[-1][1])
            self.assertEqual(len(serve.public_result(folder,"subscription")["answers"]), 2)
            with self.assertRaises(FileExistsError):
                pilot.compare(folder, respond)
            self.assertEqual(len(calls), 4)

    def test_failure_closes_without_synthesis(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp) / "execution"
            def respond(provider, prompt):
                if provider == "claude":
                    raise RuntimeError("offline fixture")
                return "回答。"
            with self.assertRaises(RuntimeError):
                pilot.compare(folder, respond)
            closure = json.loads((folder / "closure.json").read_text())
            self.assertEqual((closure["attempted"], closure["returned"]), (3, 2))
            self.assertFalse((folder / "combined.intent.json").exists())
            with self.assertRaises(ValueError):
                serve.public_result(folder, "subscription")

    def test_unapproved_run_never_looks_up_clients(self):
        with tempfile.TemporaryDirectory() as tmp, patch("pilot.find_clients") as find:
            state = Path(tmp)
            with self.assertRaises(FileNotFoundError):
                pilot.run_approved(state)
            pilot.write_json(state / "approval.private.json", {"approved": True, "included_only_verified": True, "scope_sha256": "old"})
            with self.assertRaises(SystemExit):
                pilot.run_approved(state)
            self.assertFalse((state / "execution").exists())
            find.assert_not_called()

    def test_rehearsal_can_reveal_a_scripted_change_without_a_client(self):
        with patch("pilot.call_subscription",side_effect=AssertionError):
            result=serve.rehearsal()
        self.assertEqual(result["mode"],"rehearsal")
        self.assertIn("11:45",result["answers"][result["order"].index("combined")])
        self.assertIn("切换",result["answers"][result["order"].index("direct")])


if __name__ == "__main__":
    unittest.main()
