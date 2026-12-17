# Ask around, local prototype

See the [offline model profiles and proposed secretary checks](profiles/README.md) for evidence from previous trials.

For visitor questions and peer responses, see the [desktop companion](companion/README.md). The original fixed-case comparison below is preserved for replay.

Run `python3 apps/council/serve.py`, then open `http://127.0.0.1:8774/`. The default rehearsal runs the full comparison with four scripted replies. Read the two anonymous conclusions, then reveal each method and both advisers' full texts. The rehearsal is synthetic, with zero subscription or API calls.

For this first comparison the model roles and fictional question are fixed. Two fresh Sol sessions see the same question, card and secretary instruction. Opus and Neon each see the question and an identical independent adviser instruction in fresh sessions. The synthesis session also receives the two complete adviser replies in JSON, in Opus/Neon order, without provider labels. It never sees the direct secretary reply. No adviser receives the card, the other opinions or the grading rubric. All four original outputs are kept locally, including any answer longer than the requested three sentences.

`python3 apps/council/pilot.py scope` prints the exact static inputs, template for the fourth input, model IDs, limits and SHA-256 fingerprint. The live CLI and loopback web entry points share the same pipeline. The maintainer records explicit approval of that fingerprint and verifies subscription-only billing before enabling either. The default state directory is the ignored `.runaway` inside this module; use the same state directory for the entire evaluation. A live run requires all three native clients on PATH (or `RUNAWAY_AGY` for Antigravity). API-key environment variables are excluded. Each of the three independent first-wave sessions has a 180-second deadline. The second wave consists of one synthesis attempt only after all three have succeeded and each adviser reply is at most 16,000 characters. Failure closes the remaining slots; sessions already started may finish. No retry, fallback model or paid overage. The output directory is exclusive and cannot be reused.

Once authorized, use `pilot.py run --state DIR` or `serve.py --subscription --state DIR` from this directory. The website button starts the approved batch or reads its existing result. Inspect `execution/blind.private.json` against the [scoring criteria](rubric.md) before opening the mapping and opinions. The public website remains separate from this loopback-only prototype.

Run `python3 -m unittest discover -s apps/council` for local regression checks.

## First subscription comparison

All four assigned native-client sessions returned. Each of the three independent answers identified the same 15-minute overlap and chose to retain the first batch's code and replace and proof the second batch's code. Both secretary outputs preserved that decision and used exactly three sentences. The direct answer had 147 non-whitespace characters and the combined answer had 204. The latter gave separate instructions for the printer and the backend and made the 12-minute proof versus 20-minute deadline explicit. It also requested an immediate transfer of the new code, although the second batch had a later deadline.

There was no minority on the focal decision, so minority uptake is untested. The concrete decision did not change. This was one fictional case, with one output per condition; original replies and the blinded item-level review are local.
