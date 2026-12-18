"""Offline counters and draft review plan. No live clients."""
import unittest

from apps.council.profiles import history, plan


class Profiles(unittest.TestCase):
    def test_public_receipts(self):
        report = history.analyse()
        self.assertEqual(report, history.read(history.HERE / "handoff.json"))
        self.assertEqual(sum(x["assigned"] for x in report.values()), 405)
        self.assertEqual(sum(x["returned"] for x in report.values()), 380)
        for row in report.values():
            self.assertEqual(row["matched"], 110)
            self.assertEqual(sum(c["all_clauses"] for c in row["cases"].values()), row["all_clauses"])

    def test_aggregate_only(self):
        data = history.read(history.HERE / "recent.json")
        self.assertEqual(set(data), {plan.SOL, plan.OPUS, plan.NEON})

        def counts(value):
            if isinstance(value, dict):
                for v in value.values():
                    counts(v)
            else:
                self.assertIs(type(value), int)
                self.assertGreaterEqual(value, 0)
        counts(data)
        for model, row in data.items():
            self.assertEqual(row["design"]["n"], 6)
            if model != plan.SOL:
                t = row["edition"]
                self.assertLessEqual(t["supported"] + t["undecided"], t["n"])
                self.assertEqual(t["n"], 13)
        self.assertEqual(data[plan.NEON]["extraction"]["n"], 0)

    def test_role_and_version(self):
        signals = ["constraint", "comparison"]
        opus = plan.plan(plan.OPUS, "advice", signals)
        neon = plan.plan(plan.NEON, "advice", signals)
        self.assertEqual(set(opus), set(neon))
        self.assertEqual(opus[0][0], "constraint")
        self.assertEqual(neon[0][0], "comparison")
        self.assertEqual(plan.plan("sonnet", "advice", signals)[0][0], "comparison")
        self.assertEqual(plan.plan(plan.OPUS, "advice", []), [])
        with self.assertRaises(ValueError):
            plan.plan(plan.SOL, "reply", ["switch"])

    def test_missing_or_weakened_route(self):
        a = plan.Trigger("loss", frozenset(["no replacement"]), "change")
        b = plan.Trigger("priority", frozenset(), "change")
        c = plan.Trigger("loss", frozenset(), "change")
        self.assertEqual(plan.compare_paths([a, b], [c]), ({a, b}, {c}))
        self.assertEqual(plan.compare_paths([a, b], [b, a]), (set(), set()))

    def test_silence_and_conditions(self):
        peers = ["x", "y", "z"]
        evidence = {"x": {"act"}, "y": {"act"}}
        self.assertFalse(plan.supported_by_all(peers, evidence, "act"))
        evidence["z"] = {"act if open"}
        self.assertFalse(plan.supported_by_all(peers, evidence, "act"))
        evidence["z"].add("act")
        self.assertTrue(plan.supported_by_all(peers, evidence, "act"))

    def test_length_independent_of_content(self):
        self.assertTrue(plan.fits(["A", "B", "字" * 39 + "。"]))
        self.assertFalse(plan.fits(["A", "B", "字" * 40 + "。"]))
        self.assertFalse(plan.fits(["A", "B"]))
