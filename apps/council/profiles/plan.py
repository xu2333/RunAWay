"""Offline draft review plan. Inputs are reviewer tags, never provider answers.
No client, routing decision, content parser or automatic change to the product.
"""
from dataclasses import dataclass
from typing import FrozenSet

SOL = "gpt-6.2-sol"
OPUS = "claude-opus-5-5"
NEON = "gemini-4-neon-medium"

# A role and an observed need activate a check. The model can only reorder it.
CHECKS = {
    "extraction": (
        ("permission", "Separate a one-time permission from a repeatable preference."),
        ("ask_first", "Which source makes asking a prerequisite for this action?"),
    ),
    "design": (
        ("sequence", "Distinguish actions observed in order from a list of states."),
        ("timing", "Bind each time to its event and clock. Identify missing evidence."),
    ),
    "advice": (
        ("comparison", "What favors this option over the alternative if their order is reversed?"),
        ("constraint", "Does the source actually rule out the other option doing this too?"),
        ("inference", "Separate the observed loss from assumptions about its importance."),
    ),
    "reply": (
        ("attribution", "Check each peer for this exact claim including its conditions."),
        ("inference", "Separate a documented consequence from your added assumption."),
    ),
    "closing": (
        ("attribution", "Credit only peers who supported the same claim and conditions."),
        ("switch", "Keep each independently sufficient trigger, its cause and its resulting action."),
        ("limit", "Check sentence count and length after verifying content."),
    ),
}
FIRST = {
    (SOL, "closing"): "switch",
    (SOL, "design"): "sequence",
    (OPUS, "extraction"): "ask_first",
    (OPUS, "advice"): "constraint",
    (OPUS, "reply"): "attribution",
    (NEON, "advice"): "comparison",
    (NEON, "reply"): "inference",
}


def plan(model, role, signals):
    """Preview only. A flag is a review question, never a rejection."""
    rows = CHECKS[role]
    signals = set(signals)
    if signals.difference(key for key, _ in rows):
        raise ValueError("unknown signal for role")
    first = FIRST.get((model, role))
    return sorted((row for row in rows if row[0] in signals), key=lambda row: row[0] != first)


@dataclass(frozen=True)
class Trigger:
    # Each entry represents one sufficient route, with all required parts.
    cause: str
    required: FrozenSet[str]
    action: str


def supported_by_all(peers, evidence, claim):
    """Evidence contains whole, normalized claims including qualifiers."""
    return bool(peers) and all(claim in evidence.get(peer, ()) for peer in peers)


def compare_paths(verified, draft):
    """Each missing or new route requires review. Never silently weaken a condition."""
    return set(verified) - set(draft), set(draft) - set(verified)


def fits(sentences, limit=40):
    """Check an already segmented closing, counting punctuation and spaces."""
    return len(sentences) == 3 and all(isinstance(s, str) and s.strip() and len(s) <= limit
                                       for s in sentences)
