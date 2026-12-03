# One-click extraction preview

From `apps/mobile`, run `npm ci` then `node preview/server.mjs`. Open the loopback URL printed in the terminal. One click sends the exact fictional sample request to the local service and opens the checked prompt. The service accepts only that fixed sample and replays its recorded answer. The preview consumes zero model calls. The public static website continues to let the visitor choose their chat provider.

## Choosing a provider

The first comparison prioritizes preservation of decisions and their scope on Chinese conversations. The three quality baselines are GPT-6.2 Sol, Gemini 4 Neon and Claude Opus 5.5. Standard text prices checked December 2, 2026, in USD per million uncached input / output tokens. The example assumes 12,000 billed input tokens and 2,800 billed output tokens per successful first attempt. Real tokenization, reasoning charges and failures can change the cost per accepted card.

| Candidate | Input / output | Example per attempt | Source |
| --- | --- | --- | --- |
| GPT-6.2 Sol | $2 / $10 | $0.052 | [OpenAI model details](https://developers.openai.com/api/docs/models/gpt-6.2-sol) |
| Gemini 4 Neon | $3 / $15 | $0.078 | [Google standard pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-4-neon) |
| Claude Opus 5.5 | $4 / $20 | $0.104 | [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing) |

For a first comparison, send each candidate the same six fictional inputs, once per input. Cover exact names, conditional reversals, partial assent with paired evidence, unresolved preferences, responsibility for returning a decision, and a one-time approval that must stay scoped. Use the product validator on each untouched reply. Blindly score the actual portable text against each case, alongside first-pass validity, billed cost per usable card, and elapsed time. Six samples per model can expose a fault; they give a preliminary comparison. The illustrated 18 attempts total about $1.40 under the example token counts. Consider smaller models after measuring fidelity on these baselines. A second run on unseen inputs and billing/data-handling review would precede a public default. The production API comparison is pending.


### First comparison through personal subscriptions

Six fictional cases were assigned to each native client with included usage only. Of 18 assigned slots, 13 were attempted. Sol (Codex) and Opus (Claude Code) each produced six first-pass valid cards and retained the core choices and conditions on all six. The portable Sol card omitted the source of one partially accepted proposal. Opus kept that source but added an unrequested stop-and-ask rule to the one-time approval case.

The Antigravity runner rejected the uppercase success status on Neon's first reply and closed its five remaining slots. The saved reply passed the website validator in a separate, unblinded local review. No calls were retried. This leaves one reviewed Neon card and no six-case comparison for that client. The [aggregate report](https://github.com/xu2333/RunAWay/pull/159#issuecomment-7363066329) records denominators, timing and recovery. These sessions ran through the clients; they do not measure the public API's behavior or cost.
