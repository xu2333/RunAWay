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

## Local first-visit funnel

From `apps/mobile`, run `node build.mjs --local-funnel` and `python3 -m http.server 8768 --bind 127.0.0.1 --directory funnel-dist`. Try the site at `http://127.0.0.1:8768/`. Open `/report.html` in the **same browser profile and origin** to inspect the counts. This build has no collector, analytics SDK, or outbound measurement requests. The ordinary website and installed mobile app have no recording backend or local funnel ledger.

One visit is one page load. It survives switching to a chat window; reloading starts a new visit. Only the loopback preview records a random per-load key, start time and a small set of fixed milestones in the browser. Repeated actions count once per visit. Visits older than seven days are cleared on the next load or report. The report shows conversion from each previous step and how many visits have yet to reach the next one. Restoring a saved card without preparing a request is counted separately. A copied request does not establish that it was sent to a model, and requesting a ZIP does not establish installation.

The browser regression replays five fictional visits. One leaves at the landing screen, one enters text, one takes the request and leaves, one makes a valid card and copies it, and one fixes an invalid reply and downloads a bundle. Expected stage totals are 5 → 4 → 3 → 3 → 3 → 2 → 2 → 2. These are test fixtures. Public visitor behavior remains unmeasured.

### Local music entry

From `apps/mobile`, run `npm ci` and `node build.mjs --local-music /path/to/sample.wav` with a local WAV. Serve the separate output with `python3 -m http.server 18877 --bind 127.0.0.1 --directory music-dist`. Open the root, choose **听音乐 · 问一圈**, then **试听配套音乐**, and start the player. The short-card entry still opens directly from the home screen. The WAV is copied only into the ignored preview output. Use `npm run build` for the usual site with the original two home actions.
