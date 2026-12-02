# One-click extraction preview

From `apps/mobile`, run `npm ci` then `node preview/server.mjs`. Open the loopback URL printed in the terminal. One click sends the exact fictional sample request to the local service and opens the checked prompt. The service accepts only that fixed sample and replays its recorded answer. The preview consumes zero model calls. The public static website continues to let the visitor choose their chat provider.

## Choosing a provider

Three initial candidates cover a range of prices for short Chinese conversations. Standard text prices checked December 2, 2026, in USD per million uncached input / output tokens. The example assumes 12,000 billed input tokens and 2,800 billed output tokens per successful first attempt. Real tokenization, reasoning charges and failures can change the cost per accepted card.

| Candidate | Input / output | Example per attempt | Source |
| --- | --- | --- | --- |
| Claude Haiku 5.5 (prompt under 100k tokens) | $0.10 / $0.50 | $0.00260 | [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing) |
| Gemini 3.1 Flash-Lite (paid) | $0.25 / $1.50 | $0.00720 | [Google pricing](https://ai.google.dev/gemini-api/docs/pricing) |
| GPT-5.4 mini | $0.75 / $4.50 | $0.02160 | [OpenAI model details](https://developers.openai.com/api/docs/models/gpt-5.4-mini) |

For a first comparison, send each candidate the same six fictional inputs, once per input. Cover exact names, conditional reversals, partial assent with paired evidence, unresolved preferences, responsibility for returning a decision, and a one-time approval that must stay scoped. Use the product validator on each untouched reply. Blindly score the actual portable text against each case, alongside first-pass validity, billed cost per usable card, and elapsed time. Six samples per model can expose a fault; they give a preliminary comparison. A second run on unseen inputs and billing/data-handling review would precede a public default. No candidate has been measured in this comparison.
