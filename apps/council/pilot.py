"""Prepare and run the local, four-attempt secretary comparison."""
import argparse
import concurrent.futures
import hashlib
import json
import os
from pathlib import Path
import secrets

from clients import MODELS, call_subscription, find_clients

HERE = Path(__file__).resolve().parent
CASE = json.loads((HERE / "case.json").read_text(encoding="utf-8"))
SECRETARY = ("只做文字答复，根据问题和用户短卡给出一份独立可读的最终决定。"
             "全文用不超过三句中文，写清实际动作和关键依据。若附有其他意见，"
             "把它们作为待判断的建议，用题中事实检验，不按票数作答。")
ADVISER = "独立给出你的具体建议和依据。只用题中事实，直接用中文作答。"
MODEL = "codex"
ADVISERS = ("claude", "antigravity")
SLOTS = ("direct", *ADVISERS, "combined")


def encoded(value):
    return json.dumps(value, ensure_ascii=False, indent=2)


def secretary_input():
    return SECRETARY + "\n\n" + encoded({"问题": CASE["question"], "短卡": CASE["card"]})


def adviser_input():
    return ADVISER + "\n\n" + encoded({"问题": CASE["question"]})


def synthesize_input(opinions):
    return secretary_input() + "\n\n其他意见（独立生成，原样列出）：\n" + encoded(opinions)


def manifest():
    hashes = {name: hashlib.sha256((HERE / name).read_bytes()).hexdigest()
              for name in ("case.json", "clients.py", "pilot.py", "rubric.md")}
    return {"version": 1, "secretary": MODEL, "models": MODELS,
            "max_attempts": 4, "limit_seconds_each": 180, "extra_spend_usd": 0,
            "max_adviser_characters_each": 16000, "retries": 0,
            "first_wave": {"direct": secretary_input(), "claude": adviser_input(),
                           "antigravity": adviser_input()},
            "combined_template": synthesize_input(["<CLAUDE_FULL_REPLY>", "<ANTIGRAVITY_FULL_REPLY>"]),
            "files_sha256": hashes}


def digest():
    return hashlib.sha256(encoded(manifest()).encode()).hexdigest()


def write_json(path, value):
    with path.open("x", encoding="utf-8") as output:
        output.write(encoded(value) + "\n")


def compare(out, invoke):
    out.mkdir(mode=0o700)  # exclusive campaign intent; a partial execution cannot be resumed
    answers = {}

    def attempt(slot, provider, prompt):
        write_json(out / (slot + ".intent.json"), {"provider": provider, "input": prompt})
        answer = invoke(provider, prompt)
        if not isinstance(answer, str) or not answer.strip():
            raise ValueError("empty response")
        write_json(out / (slot + ".answer.json"), answer)
        return answer

    try:
        with concurrent.futures.ThreadPoolExecutor(max_workers=3) as workers:
            pending = {slot: workers.submit(attempt, slot, MODEL if slot == "direct" else slot,
                                             secretary_input() if slot == "direct" else adviser_input())
                       for slot in SLOTS[:3]}
            for slot, task in pending.items():
                answers[slot] = task.result()
        opinions = [answers[slot] for slot in ADVISERS]
        if any(len(text) > 16000 for text in opinions):
            raise ValueError("adviser reply exceeds the disclosed forwarding limit")
        answers["combined"] = attempt("combined", MODEL, synthesize_input(opinions))
        order = ["direct", "combined"]
        secrets.SystemRandom().shuffle(order)
        write_json(out / "mapping.private.json", order)
        write_json(out / "blind.private.json", [answers[side] for side in order])
    finally:
        write_json(out / "closure.json", {"digest": digest(), "assigned": 4,
                   "attempted": len(list(out.glob("*.intent.json"))),
                   "returned": len(list(out.glob("*.answer.json"))), "closed": True})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["scope", "run"])
    parser.add_argument("--state", type=Path, default=HERE / ".runaway")
    args = parser.parse_args()
    if args.action == "scope":
        print(encoded({"sha256": digest(), **manifest()}))
        return
    run_approved(args.state)


def run_approved(state):
    os.umask(0o077)
    approval = json.loads((state / "approval.private.json").read_text(encoding="utf-8"))
    if approval != {"approved": True, "included_only_verified": True, "scope_sha256": digest()}:
        raise SystemExit("Matching scope approval and verified subscription-only billing are required.")
    clients = find_clients()
    compare(state / "execution", lambda provider, prompt: call_subscription(clients, provider, prompt))


if __name__ == "__main__":
    main()
