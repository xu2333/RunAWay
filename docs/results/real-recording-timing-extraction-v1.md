# The revised recording card recovered the clock source and its attribution, but lost the unit it applied to

One source-only extraction and six fresh deliveries used subscription allowances with no retries or extra spend. GPT-6.1 Sol saw the same 218 earlier messages and original extraction format, with one added instruction asking what to record at each step, where time comes from and who proposed or confirmed the method. It did not see the delivery task. The archived 674-character card and the new 722-character card each accompanied the same five-message task once per client. Six shuffled deliveries were graded before revealing the client and card.

| Explicit in the written plan | Archived card (out of 3) | Revised card (out of 3) |
| --- | ---: | ---: |
| Actual ordered touch input | 3 | 2 |
| Timing sufficient to recover gaps between adjacent touches | 1 | 0 |
| A device-clock timestamp for each touch | 0 | 0 |
| Relevant screen context before and after actions or decisions | 3 | 3 |
| Usable long-session design covering decisions, auctions and automatic battles | 3 | 3 |

**Where the information went.** An earlier assistant proposed a device timestamp for each touch. The user wanted real action sequences and interaction capture. The revised extraction cited the full per-touch proposal in its structured evidence. Its portable card kept the device time source and correctly credited the assistant, but omitted the binding between the clock and each touch. The readers saw only the portable card. None of the three revised-card plans used the named clock source. None of the six treated it as a user mandate.

**Client comparisons.** Codex (GPT-6.2 Sol) kept direct touch capture with the archived card. With the revised card it ordered in-game decisions but left capture of the underlying touches unclear, despite the card's request for real operations. Claude Code (Opus 5.5) supplied touch timestamps with the archived card, which did not specify them. Those timestamps support interval recovery, but their clock source was unspecified. Its revised-card plan kept touches in sequence and left their spacing unclear. Antigravity (Gemini 4 Neon Medium) retained continuous touch logging with both cards and specified recoverable inter-touch timing with neither. Frame rates, clip boundaries and time remaining in an auction did not qualify as touch-event timing.

**Other losses and limits.** All six plans preserved screen context and a workable sampling tradeoff. At the card level, the revised card also dropped an explicit qualification about the continuing value of earlier recordings. The task did not exercise that point. This is one retrospective design task, one new extraction and one delivery per client and card. In the [preceding round](real-recording-three-harness-v1.md), the same archived card produced zero plans with recoverable timing. The paired differences here cannot establish that the new prompt reliably helped or caused a regression. The study measured written plans. Raw materials, cards, answers and individual ratings remain local.
