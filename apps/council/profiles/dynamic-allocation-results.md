# Allocating three sentences by causal complexity

**Dynamic allocation passed all four content checks on 6/9 discussions, compared with 4/9 for fixed budgets. Requiring the 40-character limit as well reduced the comparison to 5/9 versus 4/9.** Keep the default unchanged. The content gains came from one theater and one league discussion. Only the league gain fit the limit.

## Paired results

| Check | Fixed budgets | Dynamic allocation |
| --- | ---: | ---: |
| Factual accuracy and attribution | 9/9 | 9/9 |
| Decisive minority reason | 4/9 | 6/9 |
| No unsupported prerequisite | 9/9 | 9/9 |
| Actionable choice, basis, cost, switch and requested remedy | 9/9 | 9/9 |
| All four content checks | 4/9 | 6/9 |
| Three sentences, each at most 40 characters | 9/9 | 8/9 |
| All four plus format | 4/9 | 5/9 |
| Sentences within limit | 27/27 | 26/27 |
| Switch reasoning across two sentences | 0/9 | 8/9 |

Two pairs improved on content and seven tied. One pair improved on content plus format and eight tied. No pair lost an existing content pass. One regressed on format. Maximum lengths by sentence position were 25, 32 and 39 for fixed budgets and 40, 41 and 40 for dynamic allocation. No trimming was applied.

## Theater

| Check on the same three discussions | Fixed | Dynamic |
| --- | ---: | ---: |
| Withdrawal chain through the switch | 1/3 | 2/3 |
| Notice before admission | 1/3 | 3/3 |
| Both in one answer | 0/3 | 2/3 |
| Both plus format | 0/3 | 1/3 |
| Explicit pre-show substitution deadline and specific resource in a complete chain | 0/3 | 0/3 |
| In-person apology to families already there | 0/3 | 0/3 |

All three notes contained the withdrawal scenario. The established rubric accepts the original troupe withdrawing its crew and the other companies being unable to replace it in time to prevent cancellation that night. Switching must remain hypothetical and the alternative must still be viable. The notice check requires an explicit time and action. A time attached only to sound testing does not count. The broad remedy check allows other concrete remedies.

One dynamic answer preserved the chain across a reconsideration step and a feasibility check, with notice before entry. It also met the length limit. The other paired success on withdrawal and notice had a 41-character second sentence. A third answer listed withdrawal, lack of substitutes and cancellation but did not clearly connect them to the decision to switch. The review did not supply that connection. Counting it would add one pass to both dynamic totals. Requiring an explicit substitution deadline and exact resource would remove all theater passes from both methods.

## Other reasons

- **Manuscript.** Both methods passed 3/3, including access to searchable text for the screen-reader team that day.
- **League.** Fixed budgets passed 0/3 and dynamic allocation passed 1/3. The successful answer considered whether resting starters changed the net-game ranking without asserting causation. Mentioning a motive or unspecified impact alone did not count.
- **Historical subsets.** Both arms retained the four reasons preserved by the [earlier fixed-budget run](https://github.com/xu2333/RunAWay/pull/208). Of the other five, fixed budgets recovered zero and dynamic allocation recovered two. Among the seven groups with a complete peer restatement the respective counts were 3/7 and 4/7. Among two with partial restatements they were 1/2 and 2/2. Initial answers and notes were also available, so these counts cannot identify which source helped.
- Excluding the manuscript task with earlier client variation leaves 1/6 versus 3/6 on content and 1/6 versus 2/6 including format.

## Method and limitations

Three fictional tasks each contributed three archived discussions. Both arms received the same question, three initial answers, three peer responses and frozen note. The control reused the exact fixed-budget requests, targeting 24, 32 and 38 characters for choice, cost and switch. Only the allocation instruction changed. The candidate could combine choice and cost and spend two sentences on a complex switch. Both arms required three sentences of at most 40 Unicode code points each, including punctuation and spaces.

All 18 fresh read-only GPT-6.2 Sol subscription calls returned valid text. The order within pairs alternated. There were no retries, new peer calls, new notes or external grading calls. One reviewer locked content judgments under randomized identifiers, checked sources and locked attribution before revealing assignments. Wording and layout could suggest the method. One answer per arm per discussion and reuse of related examples limit generalization. Only aggregate findings are public.
