# Can a local compressor get secretary sentences under the cap?

**2 of 168 sentences safely reached 40 characters or fewer**, compared with zero under the [frozen phrase replacement method](https://github.com/xu2333/RunAWay/pull/206). One success came from rewriting a necessary condition. The other came entirely from removing spaces around quantities. Keep the default unchanged.

## Outcome per original sentence

| Method | Safe at 40 or fewer | Shortened safely but still over 40 | Original retained | Damaging edit |
| --- | ---: | ---: | ---: | ---: |
| Phrase replacement | 0 | 12 | 156 | 0 |
| Clause and quantity rules | 2 | 101 | 65 | 0 |

Each row covers the same 168 distinct secretary sentences. Both successes had been left untouched by phrase replacement. Ten sentences got shorter under both methods without reaching the limit. Two shortened only under phrase replacement. The new rules retained 65 originals verbatim. No additional uncertain edits needed to be reverted after review.

## How much came from wording?

| New method | Changed | Safe at 40 or fewer | Still over 40 |
| --- | ---: | ---: | ---: |
| Spacing only | 75 | 1 | 74 |
| Wording changed, with or without spacing edits | 28 | 1 | 27 |

Spaces accounted for 594 of 636 characters removed. The wording success went from 41 to 39 characters while retaining the evidence requirement and its deadline. The spacing success went from 44 to 40. Median length fell from 69 to 63.5. All 146 originals longer than 50 characters still exceeded 40.

## Meaning review

| Overlapping source screen | Sentences | Any change under new rules | Wording changed | Safe at 40 or fewer |
| --- | ---: | ---: | ---: | ---: |
| Causality | 54 | 34 | 11 | 0 |
| Conditions | 91 | 65 | 27 | 1 |
| Uncertainty | 28 | 13 | 3 | 0 |

These screens count sentences containing keywords. They do not imply that the tagged expression itself was edited. Review found no causal reversal, changed trigger or newly asserted certainty. Only three uncertainty-tagged sentences had any wording change, so coverage of this risk is limited.

## Replay and limits

- Both methods started from the same originals. The replay checked archived source offsets, fingerprints and the previous phrase outputs. It counted Unicode code points including punctuation and internal spaces.
- The frozen local routine bound quantities to units, paired conditions with their consequences, and allowed a repeated predicate to be shared between adjacent parallel clauses. It retained originals on unsupported structures or failed checks of protected markers. The review protocol also required reverting doubtful results and counting confirmed damage separately.
- The reviewer saw all 115 changed pairs and 16 identical controls in random order with randomized sides. Aligned full sentences hid method labels, direction, lengths and source IDs. Judgments were locked before decoding. The reviewer knew the study design and could often infer direction from length or spacing.
- The corpus was already known. Lengths and masked clause patterns informed the design. These are paired replay counts, with repeated topics and one reviewer. Zero observed damage does not establish general safety.
- No new model calls or changes to default prompts. Only aggregate findings are public.
