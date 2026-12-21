# Local phrase replacement on the fixed archive

**43 of 1,833 sentences reached 40 characters without an identified loss of meaning.** The [previous single-character deletion rule](https://github.com/xu2333/RunAWay/pull/205) achieved zero on the same inputs. In the 168 secretary sentences, neither method brought any sentence within the limit. Keep the default unchanged.

## Paired results

Each sentence belongs to exactly one outcome. Any new damage or unresolved ambiguity takes precedence over length.

| Method | Safe at 40 or fewer | Shorter and equivalent but still over 40 | Unchanged | Unsafe edit |
| --- | ---: | ---: | ---: | ---: |
| Single-character deletion | 0 | 0 | 1,833 | 0 |
| Phrase replacement | 43 | 296 | 1,489 | 5 |

A length check alone passes 45 phrase outputs, including two ambiguous edits. Of the 344 changed sentences, 296 saved one character, 26 saved two, 20 saved three and two saved four. The deletion rule made no edits, so its safety rate among edits remains unknown.

| Original length | Sentences | Safe at 40 or fewer | Shorter and equivalent but still over 40 | Unchanged | Unsafe edit |
| --- | ---: | ---: | ---: | ---: | ---: |
| 41 | 151 | 36 | 0 | 114 | 1 |
| 42 | 123 | 4 | 24 | 95 | 0 |
| 43 | 108 | 3 | 24 | 80 | 1 |
| 44 | 103 | 0 | 13 | 90 | 0 |
| 45 or more | 1,348 | 0 | 235 | 1,110 | 3 |
| Secretary subset across lengths | 168 | 0 | 12 | 156 | 0 |

## Meaning checks

* Three substitutions crossed a word boundary and broke a marker of uncertainty. Nearby wording still indicated uncertainty. All three remained over length.
* Two substitutions compressed a situational condition into a time reference. Context suggested the intended reading, but the narrower interpretation remained possible. Both reached the cap and both were excluded from safe successes.
* The review found no clear reversal of causal direction. The two ambiguous conditions occurred in causal explanations. The review assessed changes relative to the original and did not validate pre-existing claims.

The same overlapping keyword screens as in the previous replay give the following coverage. A tag applies to a whole sentence and may be outside the edited span.

| Screen | Sentences | Edited | Safe at 40 or fewer | Unsafe edit |
| --- | ---: | ---: | ---: | ---: |
| Causality | 729 | 141 | 13 | 2 |
| Conditions | 954 | 273 | 29 | 1 |
| Uncertainty | 466 | 68 | 9 | 3 |

## Scope and review

The offline replay checked source hashes and all 1,863 occurrences in the previous inventory. It reused the 1,833 distinct overlength sentences and excluded the six supplemental list entries. Each method started from the original. The archive contains repeated fictional tasks and had been examined in the earlier study. This is a paired replay on known material.

The phrase table and review plan were frozen before running. Of 68 mappings, 22 matched in selected edits, accounting for 372 replacements. The single pass protected quoted and bracketed spans and allowed at most two nonoverlapping substitutions. It preferred the fewest edits that fit and then the smallest sufficient reduction. When no candidate fit, it retained the shortest candidate for review. Length includes punctuation and spaces in Unicode code points.

One reviewer assessed all 344 changed pairs plus 24 unchanged controls in shuffled order with randomized sides. The view showed aligned differences in local context, with full sentences available for inspection. It hid method labels, lengths, source identifiers and assignments. Shorter variants could still reveal direction. Borderline cases were checked in context and judgments locked before decoding the assignments. The totals were cross-checked against the stored outputs. No new model calls were made. Only aggregates are published.
