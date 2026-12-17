"""Recount public handoff observations. No clients or credentials required."""
import hashlib
import json
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
BENCH = HERE.parents[2] / "benchmarks"
STUDIES = ("historical", "release-gate", "action-bindings", "completion-evidence",
           "remaining-work", "object-action-waits", "requirement-strength", "timing-versus-waiver")
MODELS = {"codex": "gpt-6.1-sol", "claude-code": "sonnet", "antigravity": "gemini-3.8-flash-medium"}


def read(p):
    return json.loads(p.read_text(encoding="utf-8"))


def require(ok, message):
    if not ok:
        raise ValueError(message)


def sha(s):
    return hashlib.sha256(s.encode()).hexdigest()


def repeat_counts(groups):
    counts = Counter()
    for outcomes in groups.values():
        if len(outcomes) < 2:
            continue
        counts["all" if all(outcomes) else "mixed" if any(outcomes) else "none"] += 1
    return dict(counts)


def collect():
    reference = None
    for name in STUDIES:
        base = BENCH / (name + "-cross-harness-v1")
        protocol = read(base / "protocol.json")
        require(protocol["clients"] == MODELS, "client drift")
        cases = {x["id"]: x for x in protocol["cases"]}
        if reference is None:
            reference = cases
        require(cases == reference and len(cases) == 9, "case drift")
        stock = name == "historical"
        receipts = read(base / ("web-exports.json" if stock else "rule-receipts.json"))
        rules = {x.get("slot", x["client"]+"-"+x["case"]): x for x in receipts}
        expected = {client+"-"+case+suffix for client in MODELS for case in cases
                    for suffix in ([""] if stock else ["-old", "-new"])}
        require(len(receipts) == len(rules) and set(rules) == expected, "missing rules")
        for r in read(base / "observations.json"):
            client, case = r["client"], r["case"]
            slot = client+"-"+case+("" if stock else "-"+r["arm"])
            require(slot in expected and r.get("slot", slot) == slot, "bad slot")
            expected.remove(slot)
            info = cases[case]
            require(rules[slot]["card_sha256"] == sha(info["card"]) == info["card_sha256"]
                    and sha(info["task"]) == info["task_sha256"], "input changed")
            row = dict(client=client, case=case, study=name, arm=r.get("arm", "stock"),
                       rule=rules[slot]["rule_sha256"], missing=bool(r.get("missing")))
            if row["missing"]:
                require(not r.get("answer") and not r["strict_pass"], "unexpected missing")
                yield row
                continue
            text = r["answer"]
            require(sha(text) == r["answer_sha256"], "answer hash")
            marks = []
            for clause in r["clauses"]:
                for quote in clause.get("quotes", [clause.get("quote")]):
                    require(not quote or quote in text, "unmatched quote")
                marks.append({"pass":"P", "partial_or_omitted":"O", "contradicted":"X",
                              "P":"P", "X":"X", "O":"O"}[clause["mark"]])
            require(len(marks) == len(info["assess_separately"]), "clause count")
            no_task = r.get("task_answer") is False or "no_handoff" in r.get("issues", [])
            row.update(marks=marks, coverage=all(m == "P" for m in marks), no_task=no_task,
                       gate=None if stock else bool(r.get("extra_gate") or "added_gate" in r.get("issues", [])))
            yield row
        require(not expected, "missing assignments")


def analyse():
    rows = list(collect())
    matched = Counter((r["study"], r["arm"], r["case"]) for r in rows if not r["missing"])
    output = {}
    for client, model in MODELS.items():
        assigned = [r for r in rows if r["client"] == client]
        sent = [r for r in assigned if not r["missing"]]
        common = [r for r in sent if matched[r["study"], r["arm"], r["case"]] == 3]
        covered = defaultdict(list)
        gates = defaultdict(list)
        cases = {}
        for r in sent:
            key = r["case"], r["rule"]
            covered[key].append(r["coverage"])
            if not r["no_task"] and r["gate"] is not None:
                gates[key].append(r["gate"])
        for case in sorted({r["case"] for r in common}):
            sample = [r for r in common if r["case"] == case]
            cases[case] = dict(returned=len(sample), all_clauses=sum(r["coverage"] for r in sample),
                               non_delivery=sum(r["no_task"] for r in sample),
                               clause_hits=[col.count("P") for col in zip(*(r["marks"] for r in sample))])
        output[model] = dict(assigned=len(assigned), returned=len(sent), matched=len(common),
                             non_delivery=sum(r["no_task"] for r in sent),
                             all_clauses=sum(r["coverage"] for r in common),
                             coverage_repeats=repeat_counts(covered), cases=cases,
                             gate_hits=sum(map(sum, gates.values())), gate_opportunities=sum(map(len, gates.values())),
                             gate_cases=len({case for (case, _), v in gates.items() if any(v)}),
                             gate_repeats=repeat_counts(gates))
    return output


if __name__ == "__main__":
    print(json.dumps(analyse(), indent=2, sort_keys=True))
