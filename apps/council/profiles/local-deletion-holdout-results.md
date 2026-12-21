# Local deletion on previously unused archive sentences

The frozen rule made no edits. All 1,833 distinct overlength sentences remained above 40 characters. No meaning changed because no text changed. **The error rate among edits is unknown** because there were no edits to evaluate. Keep the default unchanged.

## Coverage

| Archived sentences | Count | Safely shortened to 40 or fewer | Unchanged | Harmful deletion |
| --- | ---: | ---: | ---: | ---: |
| Exactly 41 characters | 151 | 0 | 151 | 0 |
| At least 42 characters | 1,682 | 0 | 1,682 | 0 |
| All distinct overlength sentences | 1,833 | 0 | 1,833 | 0 |
| Secretary outputs only, included above | 168 | 0 | 168 | 0 |

The secretary subset includes direct decisions and synthesized closings. Only 2/168 were exactly 41 characters. The other 166 were outside the one-character rule's scope.

## Why no sentence changed

The rule only considers a 41-character sentence for deletion. Of those 151 sentences, 85 were skipped by quotation or bracket guards. Among the remaining 66, 59 lacked either target character. In the final seven, the characters occurred only within a word meaning “rule” or a conjunction meaning “moreover.” Removing a character would break those expressions. A separate pattern check found no qualifying connective even among the guarded sentences.

Among the 151, overlapping keyword screens flagged 43 for causal language, 69 for conditions and 31 for uncertainty. All were byte-identical after processing. These are coverage indicators, not independent semantic ratings. In particular, the test gives no evidence about how often an actual deletion would preserve a necessary cause, an exception or a qualification.

## Method and limits

* The local replay used the [previous deletion rule](https://github.com/xu2333/RunAWay/pull/204) with its final fixed-expression safeguard. There were zero new model calls. The input inventory, rule fingerprints and evaluation plan were locked before processing. No rule was tuned on this batch.
* The source inventory covered 992 archived fictional-task answer files from decision, discussion and handoff exercises. The design tasks, their follow-ups, the earlier profile comparisons, synthetic probes and personal-task archives were excluded. A total of 601 files supplied 1,863 overlength sentence occurrences. Exact text deduplication left 1,833. The material includes repeated tasks and is not a random sample of future users.
* The local parser took contiguous Chinese prose with sentence-ending punctuation, excluded code, tables and inline Markdown markup, and counted Unicode code points including punctuation and internal spaces. It did not shorten sentences to fit the test. Six additional unpunctuated list entries were checked separately and all remained unchanged.
* The review packet used randomized identifiers and side order, hiding source, lengths and assignments. It included all changes and 24 sampled unchanged pairs. All 24 were identical, so this procedure could only check unchanged cases. The full set was also checked byte for byte against the source files. Only anonymous aggregate findings are public.
