# Preserving a decision-changing tradeoff

This trial holds the four-fault night-shift question, the original portable card, and both full adviser replies in their original order fixed. The baseline input is the prior synthesis request byte for byte. The candidate adds one generic sentence to its first instruction paragraph. The production default is unchanged.

> 如果另一种可行做法在用户可能看重的方面更好，请说清改选它能保住什么、又会放弃什么。

Only the secretary is called, using four new GPT-6.2 Sol subscription sessions, two per instruction in old/new/new/old order. Each attempt has a 180-second limit, extra spend ceiling of zero and no retry or refill. The session receives one fixed synthesis request. There are no new adviser calls. A failed slot closes the remaining budget, and missing replies stay in each denominator of two. No earlier secretary answers, scores, model identities of the advisers or assessment instructions are inserted. The private request material and individual reviews remain local.

See the [frozen blind assessment](rubric.md) for the joint endpoint and denominator.

Run `python3 trial.py freeze PREVIOUS_STATE NEW_STATE` with the locally retained four-fault packet to build the exact requests. This performs no inference. The live entrypoint requires a separate scope-bound approval in NEW_STATE and writes its first execution record exclusively.

## Subscription results

All four new secretary sessions returned. The anonymous scores were sealed before opening the method key. Each denominator below is two independently generated answers on the same fixed input.

| Criterion | Prior prompt | Added tradeoff sentence |
| --- | ---: | ---: |
| Executable first sentence with both testing branches | 2/2 | 2/2 |
| Correct lower expected missed deliveries under testing | 2/2 | 2/2 |
| Testing can leave 24 readers waiting | 2/2 | 0/2 |
| Rewriting the north batch caps missed deliveries at 12 | 0/2 | 2/2 |
| Clear answer within three sentences | 2/2 | 2/2 |
| All criteria in the same answer | **0/2** | **0/2** |

In both baseline answers the 12-person figure appeared only as an average. Both candidate answers made the alternative's guarantee explicit but mentioned 24 only as the number of north cards repaired. Both also spent part of their final sentence discussing the south-only option. The operational decision was consistent across all four outputs. The added instruction exchanged one omission for another and did not improve the joint endpoint. These four outputs do not establish what caused the omissions. The default secretary prompt stays unchanged.

## Same-basis follow-up

This comparison reused the four-fault question, card and both complete adviser opinions. The control was the previous trial's *candidate*. The new instruction replaced its added sentence with “请用同一口径比较首选方案和备选方案，让读者看清各自能得到什么收益、要承担什么风险。” Both inputs were 2,509 characters. Four fresh GPT-6.2 Sol subscription sessions returned, two per arm, with no retries or extra spend. No new adviser sessions were used. The assessment used the [existing rubric](rubric.md) and the anonymous ratings were sealed before revealing the method key. [Preregistration](https://github.com/xu2333/RunAWay/pull/164#issuecomment-7376050301)

| Criterion | Previous candidate | Same-basis instruction |
| --- | ---: | ---: |
| First sentence gives the test and both repair branches | 2/2 | 2/2 |
| Testing has fewer expected missed deliveries | 2/2 | 2/2 |
| Testing can leave 24 readers waiting | 1/2 | 2/2 |
| Rewriting north caps missed deliveries at 12 | 2/2 | 2/2 |
| Clear answer within three sentences | 2/2 | 2/2 |
| All criteria in the same answer | **1/2** | **2/2** |

All four recommended testing first. The one omission concerned the downside of that choice. Reporting that 24 north cards could be repaired did not tell the reader that up to 24 people could still miss their Saturday delivery. The previous candidate also varied across batches, scoring 0/2 on the joint endpoint in the earlier trial and 1/2 here. This is one fixed case with two generations per arm. The production default stays unchanged.
