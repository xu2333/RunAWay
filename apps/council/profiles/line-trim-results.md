# Editing only the sentences over 40 characters

One editing pass brought three of four flagged sentences within the limit. All four previously preserved minority reasons survived. The only theater sentence that carried the full withdrawal condition came back unchanged at 41 characters. The default remains unchanged.

## Results on nine fixed answers

| Measure | Before | After |
| --- | ---: | ---: |
| Factual accuracy and attribution | 9/9 | 9/9 |
| Key minority reason | 4/9 | 4/9 |
| No unsupported gate | 9/9 | 9/9 |
| Actionable choice, basis, cost, switch and requested remedy | 9/9 | 9/9 |
| All four content checks | 4/9 | 4/9 |
| Three sentences within the limit | 5/9 | 8/9 |
| All four plus format | 2/9 | 3/9 |
| Sentences at or below 40 characters | 23/27 | 26/27 |
| Flagged sentences at or below 40 characters | 0/4 | 3/4 |
| Theater withdrawal chain | 1/3 | 1/3 |
| Theater chain with an explicit pre-show deadline | 0/3 | 0/3 |
| Theater chain plus format | 0/3 | 0/3 |

All nine pairs tied on every content check. The four targeted answers passed all four checks in 2/4 cases both times. One of those two became compliant with the length limit. Across all nine answers, one gained a joint content and format pass, eight tied and none regressed. The five answers that needed no edits count toward the nine-answer totals only.

* **Theater.** The one full chain remained conditional on the veteran troupe removing an essential resource, no replacement being available, cancellation resulting and the alternative still being viable. As in the [baseline study](https://github.com/xu2333/RunAWay/pull/202), inability to replace the resource in time for that night's show counted semantically. The explicit deadline check is separate. The shorter theater answer kept the lack of a replacement and cancellation but still omitted the withdrawing party.
* **Manuscript and league.** The manuscript answer preserved the same-day accessibility cost and its alternative switch conditions. The league answer kept uncertainty about the committee's effect on the ranking. It still left the specific effect of resting players on the margin implicit.

## Procedure and limits

The baseline was the nine archived candidate answers across three fictional tasks. A local check counted Unicode code points including punctuation and spaces, excluding JSON syntax. Only four second sentences were long, all by one character. Each of four fresh GPT-6.2 Sol subscription sessions received one isolated sentence and the same instruction to shorten it minimally while preserving the meaning. All four returned. There were no retries or manual edits. The three successful edits each deleted one connective character. The other 23 sentences and surrounding JSON were verified byte for byte.

One reviewer scored the shuffled complete answers with the before/after labels and lengths hidden, locked the content ratings, checked sources and locked attribution before unmasking. Identical pairs shared a rating, giving 12 distinct texts. The baseline ratings matched the archived content scores. Familiar wording and near duplicates could suggest the pairing. Only two targeted answers had the key reason to begin with, and only one of those became short enough. This test does not establish reliability on longer overruns. Only aggregate results are public.
