"""Reproduce the four-fault packet from the archived five-fault case, offline."""
import json
from fractions import Fraction
from pathlib import Path
import subprocess
import sys

BASE = "90703dd8b31aa098c8ca5ef1ac2a310d7efddb39"
HERE = Path(__file__).resolve().parent


def archived(file):
    return subprocess.check_output(["git", "show", BASE + ":apps/council/" + file], cwd=HERE)


def replace_once(raw, old, new):
    if raw.count(old) != 1:
        raise ValueError("unexpected base file")
    return raw.replace(old, new)


def stage(target):
    case = archived("cases/night-dispatch/case.json")
    case = replace_once(case, "，5 次整批写错。".encode(), "，4 次整批写错。".encode())
    rubric = archived("cases/night-dispatch/rubric.md")
    old = (b"Using 5/12 as a descriptive estimate, the expected incremental gains for south and north are 12 and 15. "
           b"Testing, fixing 24 north if faulty and 8 south otherwise, yields an estimated 14 2/3 with a lower bound of 8.")
    new = (b"Using 4/12 as a descriptive estimate, the expected incremental gains for south and north are both 12. "
           b"Testing, fixing 24 north if faulty and 8 south otherwise, yields an estimated 13 1/3 with a lower bound of 8. "
           b"The corresponding expected numbers of missed deliveries for south, north, and test first are 12, 12, and 10 2/3; "
           b"their worst cases are 36, 12, and 24. Do not confuse guarantees about incremental gains with total misses.")
    rubric = replace_once(rubric, old, new)
    p = Fraction(4, 12)
    assert 24*p+8*(1-p) == Fraction(40,3) and 24*p+4*(1-p) == Fraction(32,3)
    target.mkdir(parents=True, exist_ok=False)
    for file in ["pilot.py", "clients.py"]:
        (target/file).write_bytes(archived(file))
    (target/"case.json").write_bytes(case)
    (target/"rubric.md").write_bytes(rubric)
    packet = subprocess.check_output([sys.executable, str(target/"pilot.py"), "scope"])
    return json.loads(packet)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Pass the path of a new staging directory.")
    print(json.dumps(stage(Path(sys.argv[1])), ensure_ascii=False, indent=2))
