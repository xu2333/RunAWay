# Local deletion versus an archived single-sentence edit

On these nine answers the local rule reproduced all nine [archived secretary outputs](line-trim-results.md) byte for byte with zero new model calls. Each method shortened three of the four flagged sentences and left the fourth at 41 characters. Neither method brought the only complete theater withdrawal condition within the limit. The default remains unchanged.

## Paired results

| Measure | Original | Archived secretary | Local deletion |
| --- | ---: | ---: | ---: |
| Factual accuracy and attribution | 9/9 | 9/9 | 9/9 |
| Key minority reason | 4/9 | 4/9 | 4/9 |
| No unsupported prerequisite | 9/9 | 9/9 | 9/9 |
| Actionable decision, basis, cost, switch and requested remedy | 9/9 | 9/9 | 9/9 |
| All four content checks | 4/9 | 4/9 | 4/9 |
| All three sentences within the limit | 5/9 | 8/9 | 8/9 |
| All four plus format | 2/9 | 3/9 | 3/9 |
| Sentences within 40 characters | 23/27 | 26/27 | 26/27 |
| Flagged sentences within 40 characters | 0/4 | 3/4 | 3/4 |
| Complete theater withdrawal condition | 1/3 | 1/3 | 1/3 |
| Complete condition with explicit replacement deadline | 0/3 | 0/3 | 0/3 |
| Complete condition plus format | 0/3 | 0/3 | 0/3 |

The three edits each removed a single connective. The reviewer found no change to the decision, alternatives, causal conditions or uncertainty. One shortened causal phrase read less smoothly. All four previously retained reasons survived. Two of the four targeted answers passed the content checks before editing, and one of those two met the length limit afterward. The other 23 sentences and the surrounding JSON remained byte-identical. The five answers without length violations count only toward whole-set totals.

The theater answer that kept the troupe's possible withdrawal, the lack of a replacement, the resulting cancellation and a viable alternative had no eligible deletion. The semantic check counted cancellation that night for lack of a substitute as conveying timing. The stricter check required an explicit deadline before the performance. The missing link between resting players and the league ranking remained absent.

## Scope and limitations

The local pass started with the original nine candidate answers. It counted Unicode code points including punctuation and spaces. It attempted one deletion only in a 41-character sentence, first looking for a redundant conditional connective and then a causal connective in a short phrase. It skipped protected constructions and kept the original when neither pattern applied. No truncation, punctuation stripping, second pass or manual repair was allowed.

The rule was fixed before the replay on previously seen material. One reviewer scored shuffled, unlabeled complete texts from all three columns. Identical texts within a discussion shared one rating, leaving 12 distinct texts. Content scores were locked before source checks, and source checks before unmasking. Ratings matched the archived scores. Familiar wording limits blinding. Exact agreement here does not establish equivalence on new inputs.

A separate synthetic check after scoring exposed an unsafe deletion in a fixed Chinese expression. A local exclusion prevented that deletion on three constructed examples without changing any of the nine outputs. These examples are excluded from the table. No rule was deployed. Only aggregate results are public.
