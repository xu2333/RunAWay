# Putting the switch condition first in a three-sentence decision

Keep the existing default. The new instruction moved the switch condition to the first sentence in all nine discussions. Both methods passed all four content checks on the same four discussions. Neither recovered any of the four reasons previously lost in compression.

## Matched results

| Measure | Control | Switch first |
| --- | ---: | ---: |
| Switch condition first | 0/9 | 9/9 |
| Factual accuracy and attribution | 9/9 | 9/9 |
| Key minority reason | 4/9 | 4/9 |
| No unsupported gate | 9/9 | 9/9 |
| Actionable choice, reason, cost, switch and requested remedy | 9/9 | 9/9 |
| All four | 4/9 | 4/9 |
| Three sentences of up to 40 characters each | 7/9 | 6/9 |
| All four plus format | 3/9 | 3/9 |
| Reason previously lost during compression | 0/4 | 0/4 |
| Reason previously retained in the final answer | 4/4 | 4/4 |
| Reason complete in the notes | 2/6 | 2/6 |
| Reason complete in a peer response | 4/7 | 4/7 |
| Reason only partly restated by peers | 0/2 | 0/2 |
| Manuscript, all four | 3/3 | 3/3 |
| Theater, all four | 0/3 | 0/3 |
| League, all four | 1/3 | 1/3 |

Every pair tied on each content check. The control kept 25/27 sentences within 40 characters (maximum 41) and the candidate kept 23/27 (maximum 42), counting spaces and punctuation. Two discussions gained format compliance and three lost it. When both content and format were required, one pair improved, seven tied and one regressed.

## What survived compression

* **Theater.** All three fixed notes contained the complete reason for switching. Neither method retained it, even in the one discussion where a peer response had spelled it out. In each arm, two of three answers linked missing performers or puppets to cancellation and one gave a general feasibility condition. None identified the veteran troupe and what it might withdraw together or explained that nobody could replace the missing resources before the show. All six required a viable alternative and avoided asserting ownership. Advance notice survived in 3/3 controls and 2/3 candidates. Neither arm retained the in-person apology. These details were tracked separately from the basic remedy.
* **League.** Both arms preserved the uncertainty about whether resting players affected the comparability of net margins in one discussion. Both lost it in another despite complete notes. The fact that a lineup decision is irreversible does not establish that effect.
* **Manuscript.** All six linked the availability of text that day to the accessibility team's ability to start work. Requiring explicit mention of searchability reduces this score from 3/3 to 2/3 for the candidate and leaves the control at 3/3. Excluding this task because of a client change during the original upstream collection leaves both at 1/6 on content.

The historical subsets overlap. Both arms retained the reason in 2/2 discussions where the [earlier study](notes-results.md) had it in both notes and final answer, and 2/2 where only the final answer had it. Both scored 0/4 where only the notes had it (three theater discussions and one league discussion), and 0/1 where neither had it.

## Method and limits

The control reused the nine control requests from the [preceding comparison](https://github.com/xu2333/RunAWay/pull/200). Each contained a fictional question, three initial answers, three peer responses and the same unedited note for both arms. The candidate added only an instruction to state the switch condition first and use the other two sentences for the decision and cost. The starting arm alternated across adjacent pairs. All 18 GPT-6.2 Sol subscription calls returned in fresh sessions without retries. No new peer, note or judge calls were made.

One reviewer scored shuffled final answers, locked the assessments, checked claims against the sources and locked that review before revealing assignments. Sentence order could suggest the method. Only one task had a minority choice. The other two had distinct reasons for the same choice. These nine discussions cover three tasks and cannot establish a general effect or identify which source the model relied on. Only aggregates are public.
