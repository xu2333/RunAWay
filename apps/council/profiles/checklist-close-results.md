# Does a checklist recover details in a three-sentence close?

**Keep the current default.** The checklist workflow passed all four content checks in 2 of 9 planned cases, compared with 4 of 9 for direct dynamic allocation. Both methods lost every in-person apology. One checklist run timed out. Among the eight complete pairs, the checklist won none, tied six and lost two on both the content and the combined measures.

## Final answers

| Check | Dynamic allocation | Checklist with conditional rewrite |
| --- | ---: | ---: |
| Available | 9/9 | 8/9 |
| Accurate facts and attribution | 9/9 | 8/9 |
| Key minority reason kept | 5/9 | 4/9 |
| No invented prerequisite | 8/9 | 6/9 |
| Actionable decision, basis, cost, switch and requested remedy | 9/9 | 8/9 |
| All four content checks | 4/9 | 2/9 |
| Three sentences of at most 40 characters each | 8/9 | 6/9 |
| All four plus format | 4/9 | 2/9 |

Missing work stays in the planned denominator and earns no pass. It is separate from observed errors. On complete pairs the combined counts were 4/8 and 2/8. No observed final answer invented group agreement. Four sentences exceeded the cap by one character, one in the control and three across two checklist answers.

The two paired losses were an additional pre-signing check on the manuscript task and an unnamed withdrawing party in the theater task. We scored a direct instruction to investigate before signing as a new gate. A conditional switch if evidence appeared before signing remained acceptable. As a sensitivity check, waiving all three disputed gates would yield 5/9 versus 4/9 on content and 4/9 versus 3/9 with format.

## From notes to delivery

Each row covers three discussion sets for one fictional task. The notes were identical across methods. The last two columns count delivered answers.

| Detail | Fixed notes | Dynamic | Checklist |
| --- | ---: | ---: | ---: |
| Manuscript, same-day searchable text for the screen-reader team or its loss | 3/3 | 3/3 | 3/3 |
| Theater, full withdrawal condition | 3/3 | 2/3 | 1/3 |
| Theater, notice before admission | 3/3 | 1/3 | 2/3 |
| Theater, in-person apology to families already there | 3/3 | 0/3 | 0/3 |
| Theater, withdrawal condition and timed notice together | 3/3 | 0/3 | 1/3 |
| Theater, withdrawal condition and both remedies together | 3/3 | 0/3 | 0/3 |
| League, resting starters could affect net-game comparisons | 3/3 | 0/3 | 0/3 (one missing) |

The theater condition requires the original troupe hypothetically pulling essential puppets or crew, no timely replacement and the resulting cancellation as grounds to switch. All six answers retained the viability requirement for the alternative. None spelled out both a specific resource and the precise deadline for replacing it. A deadline for confirming the switch alone did not count as a notification deadline. The broad delivery check allowed other concrete remedies.

Of seven discussions where peer review had retained the key reason, each method kept three, with one missing checklist answer. In the two discussions with incomplete peer coverage, the control recovered two reasons from the available materials and the checklist workflow recovered one.

## Where the workflow lost details

- All three theater lists preserved the notice deadline. Two omitted the apology and one reduced it to an explanation. Neither an in-person apology nor an in-person explanation to families survived in any final answer. Two lists kept the full withdrawal condition. One of those was flagged as incomplete in the draft and still lost the actor and resource after rewriting. The third list omitted the actor and passed its own narrower check.
- Two league lists raised the uncertain effect of resting starters on the margin. Both corresponding drafts marked those items incomplete. Neither rewrite restored the link. One added a possible motive for resting players. The remaining list omitted the link before its draft timed out.
- In two manuscript cases the lists described conditional switches. Both drafts marked the relevant conditions covered while directing a pre-signing check. Both rewrites kept that extra gate.

Across the eight completed self-checks, 116 of 136 items were marked incomplete. A flag can cover several details at once. It does not identify which detail was missing. Every completed draft triggered the single permitted rewrite. All eight drafts fit the length cap. Six rewrites still fit. Intermediate drafts were inspected only after unblinding and never substituted for a final answer.

## Design and limits

This comparison reused the nine discussions and notes from [the preceding study](https://github.com/xu2333/RunAWay/pull/214). The direct arm used the same dynamic prompt as its control. Both arms received the question, three initial answers, three responses and a fixed note. The experimental arm first listed concrete decision-critical items, then drafted three sentences and marked each item covered or incomplete. Any incomplete item triggered one rewrite with the list, draft and coverage flags. Length alone did not trigger a rewrite. Order alternated by pair.

The batch stopped after 35 of at most 36 fresh read-only GPT-6.2 Sol subscription calls. Nine direct closes, nine lists, nine draft attempts and eight rewrites were submitted. The last league draft hit the 180-second client timeout. Local submission and cleanup timestamps were about 833 seconds apart for this attempt. That interval includes cleanup and does not establish model runtime or the cause of the discrepancy. There was no retry, substitution, recovery or extra judge call.

One reviewer locked content scores under random identifiers and verified sources before revealing assignments. Punctuation and spaces count toward 40 characters. Wording may give away the method. Each task was repeated with three different discussions, with one generation per arm per set. The workflow also changes the number of calls. These observations do not isolate the effect of self-checking. Only aggregate results are public.
