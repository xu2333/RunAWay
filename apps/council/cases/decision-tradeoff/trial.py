"""Freeze or execute the fixed-advice synthesis comparison."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import secrets
import shutil
import sys

HERE = Path(__file__).resolve().parent
COUNCIL = HERE.parents[1]
sys.path.insert(0, str(COUNCIL))
from clients import call_subscription, MODELS

ADDITION = "如果另一种可行做法在用户可能看重的方面更好，请说清改选它能保住什么、又会放弃什么。"
BASE_SHA = "6f34d58661e3767a6eae96d64d54c036b15b177a34b36b9694a968ad102c5a67"
ORDER = ("old", "new", "new", "old")


def sha(data):
    return hashlib.sha256(data).hexdigest()


def dump(path, obj):
    with path.open("x", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=2)
        f.write("\n")


def load(path):
    return json.loads(path.read_bytes())


def packet(requests):
    return {"model": MODELS["codex"], "max_attempts": 4, "seconds_per_attempt": 180,
            "extra_spend_usd": 0, "retries": 0, "order": ORDER,
            "inputs": {k: sha(v.encode()) for k, v in requests.items()},
            "files": {p.name: sha(p.read_bytes()) for p in (HERE/"trial.py", HERE/"rubric.md", COUNCIL/"clients.py")}}


def fingerprint(obj):
    return sha(json.dumps(obj, sort_keys=True, ensure_ascii=False).encode())


def freeze(previous, state):
    old = load(previous/"execution/combined.intent.json")["input"]
    if sha(old.encode()) != BASE_SHA:
        raise ValueError("prior synthesis input mismatch")
    head, sep, body = old.partition("\n\n")
    if not sep:
        raise ValueError("missing instruction boundary")
    case, opinions = body.split("\n\n其他意见（独立生成，原样列出）：\n")
    source = load(previous/"runner/case.json")
    assert json.loads(case) == {"问题": source["question"], "短卡": source["card"]}
    assert json.loads(opinions) == [load(previous/f"execution/{slot}.answer.json") for slot in ("claude", "antigravity")]
    requests = {"old": old, "new": head + ADDITION + sep + body}
    scope = packet(requests)
    state.mkdir(mode=0o700, exist_ok=False)
    dump(state/"requests.private.json", requests)
    dump(state/"scope.json", scope)
    dump(state/"approval.private.json", {"approved": False, "included_only_verified": False,
                                         "scope_sha256": fingerprint(scope)})
    print(fingerprint(scope))


def run(state):
    requests = load(state/"requests.private.json")
    scope = packet(requests)
    if fingerprint(scope) != fingerprint(load(state/"scope.json")):
        raise SystemExit("Frozen scope mismatch.")
    if load(state/"approval.private.json") != {"approved": True, "included_only_verified": True,
                                               "scope_sha256": fingerprint(scope)}:
        raise SystemExit("Exact-scope approval with subscription-only billing required.")
    codex = shutil.which("codex")
    if not codex:
        raise SystemExit("Missing Codex subscription client.")
    out = state/"execution"
    out.mkdir(mode=0o700)
    rows = []
    try:
        for i, method in enumerate(ORDER, 1):
            dump(out/f"{i}.intent.json", {"method": method, "input_sha256": scope["inputs"][method]})
            answer = call_subscription({"codex": codex}, "codex", requests[method])
            if not isinstance(answer, str) or not answer.strip():
                raise ValueError("empty reply")
            dump(out/f"{i}.answer.json", answer)
            rows.append((i, method, answer))
    finally:
        secrets.SystemRandom().shuffle(rows)
        dump(out/"blind.private.json", [r[2] for r in rows])
        dump(out/"mapping.private.json", [{"slot": r[0], "method": r[1]} for r in rows])
        dump(out/"closure.json", {"scope_sha256": fingerprint(scope), "assigned": 4, "attempted": len(list(out.glob("*.intent.json"))),
                                  "returned": len(rows), "closed": True})


if __name__ == "__main__":
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="action", required=True)
    prep = sub.add_parser("freeze")
    prep.add_argument("previous", type=Path)
    prep.add_argument("state", type=Path)
    sub.add_parser("run").add_argument("state", type=Path)
    args = parser.parse_args()
    if args.action == "freeze":
        freeze(args.previous, args.state)
    else:
        run(args.state)
