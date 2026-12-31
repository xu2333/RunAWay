# Ask two or three models from RunAWay

Open [问一圈](https://zichengxu.com/runaway/ask.html) on your own Mac or Linux computer. The original [#ask](https://zichengxu.com/#ask) link still works.

If you already have the [local Mac helper](desktop/README.md), open it and [connect it here](https://zichengxu.com/runaway/ask.html?mac=1). Skip directly to step 3. The following setup is for the shortcut and manual versions.

1. The shortcut and manual paths require Git and Python 3.9+. Use existing installations of [Codex](https://developers.openai.com/codex/auth/), [Claude Code](https://code.claude.com/docs/en/authentication) and [Antigravity CLI](https://antigravity.google/docs/install/?tab=cli). The commands are `codex`, `claude` and `agy`. If needed, set `RUNAWAY_AGY` to the absolute path of the executable.
   One client is enough for extraction. Discussion needs two or three. Missing clients are skipped.

2. On a Mac, choose **找不到 RunAWay？ → 高级设置** and click **下载 Mac 快捷指令**, open the file in Chrome downloads and review it before adding it under the name RunAWay. Return to Chrome and click **启动 RunAWay**. Confirm the system prompt and return to the tab. Shortcuts needs permission to [run scripts](https://support.apple.com/guide/shortcuts-mac/advanced-shortcuts-settings-apdfeb05586f/mac). The website cannot grant this permission or install clients. Only use a shortcut you trust. A shortcut session ends after the last disconnect or five minutes without a first pairing. You can also stop it in the menu bar.

   On Linux or for manual setup on Mac (**其他连接方式 → 手动启动助手**), click **下载助手并复制命令**. Save to Downloads, paste the displayed command in Terminal and press Return. Keep Terminal open. If copying is blocked, select the text manually. The browser remembers the generated filename suffix for the next launch. If the connector is already running, skip the download. If you used an earlier version, stop it with Ctrl+C and replace the download.
3. Click **连接这台电脑**. In the local confirmation tab choose your secretary. Verify your plans, turn off metered usage and automatic top-ups and then allow the connection. Allow local network access in Chrome if prompted. The page shows the next account that needs attention. Complete sign-in in the provider's own browser flow. If the browser does not open, run the suggested login command in another terminal and check again.
4. Enter a question and click **问一圈**. The same page displays progress, the conclusion and both rounds. Refreshing checks the existing job. Use **管理连接** to disconnect or change the secretary by pairing again. In manual mode stop the connector with Ctrl+C.

## Select models or repeat just the summary

A compatible helper shows **Auto** below each signed-in provider. Select a model and reasoning effort, then choose **完成**. Auto uses the existing recommended model and its default effort. The helper supplies a preset list. It cannot verify model access or paid usage settings. This browser remembers choices per provider across accounts. Check them when switching accounts. Extraction uses the selected secretary's settings.

If the last call fails after both rounds finish, **只重新总结** makes one additional call with the original secretary, settings, question, optional card and all responses. Refreshing the same tab does not spend a call. Starting a new task, disconnecting, session expiry or closing the helper ends access to the retry. Earlier failures do not offer it. An existing helper without these controls needs an update.

## Use a card in discussions

Choose [让新 Agent 了解我的偏好](https://zichengxu.com/runaway/ask.html#card) or [start with an installed Mac helper](https://zichengxu.com/runaway/ask.html?mac=1#card). Update older helpers first. Shortcut users need to download the new signed shortcut because the launcher checks the connector digest. Select a conversation, pair once and review the displayed excerpt. Remove sensitive information before sending. **自动提炼** sends it and the standard extraction instructions to your chosen secretary once. Additional subscriptions are only needed for discussion. The reply must pass the same evidence, source and length checks as manual import. A failure leaves the previous card alone. Keep the tab open until it finishes.

Read the portable prompt, then click **用这张卡问一圈** to replace the single saved card. The browser keeps the prompt (up to 768 characters) and secretary identifier in local storage until deleted. Anyone using this browser profile can read it. The binding is to the provider, not an account identity. Delete it before sharing the computer or switching accounts. No transcript, evidence archive or extraction result is saved there. Provider clients may keep their own records.

Only the closing call gets the entire enabled short card as preference context and selects relevant preferences subject to the current request. This adds no model call. Supplying a card does not prove it was followed. **这次不带卡** skips just this discussion. Choosing another secretary leaves the stored card inactive. **查看或删除短卡** lets you inspect, replace or remove it. You can also delete it on the homepage without connecting. Disconnecting alone leaves the saved card in place.

## What leaves the computer

Pairing gives the website a random local capability for up to 12 hours. It is kept in tab session storage. The connector binds only to 127.0.0.1 on port 8784 for the manual and shortcut versions or 8785 for the Mac app. Only the exact website origin with a valid pairing can use its discussion endpoints. The homepage and [manual card flow](https://zichengxu.com/#card) still block fetches. The connected card flow runs on the discussion page. Questions and replies pass directly between the browser and the local process. The connector retains the most recent job for each of up to eight sessions in memory. Provider clients may keep their own records.

The local process calls the user's unmodified official clients. Each provider receives the question, then all initial answers. The secretary also receives all responses. RunAWay never asks for a provider password, OAuth code, token or API key. The website receives coarse login states. Only the local client runs login and handles its own credentials. See [Claude Code authentication and credential use](https://code.claude.com/docs/en/legal-and-compliance) and [Google plan settings](https://antigravity.google/docs/plans/).

A discussion uses up to five calls with two clients or seven with three. Defaults are GPT-6.2 Sol, Claude Opus 5.5 and Gemini 4 Neon Medium, with a 180-second limit per call. There are no automatic retries or API fallbacks. Unknown or unsupported sign-in states block submission. A supported login does not prove that the model is included, that quota remains or that paid overages are off. Check those settings in each provider account before allowing access. A failed round stops the next one. If the secretary misses the three-sentence format, the full answer appears with a notice.

## Offline verification

Run `python3 -B -m unittest discover -s apps/council`. From `apps/mobile`, run `npm ci`, `npm run build` and `npm test` with Chromium installed. Set `RUNAWAY_CHROME` to use an existing Chrome binary. The browser test downloads the actual connector and uses three offline executables. It exercises the account flow, blocked API authentication, denied origins, all seven inputs, refresh, duplicate prevention and revocation. This test consumes no provider quota.

### Live film-booking check

One visitor run from the official site reused the [film question that previously split two advisers](../cases/competing-grounds/README.md). Each client independently chose the winner of the branch vote (2–1), although the other film won the individual tally (13–11). Each received the three complete first answers before responding. Booking changes: **0/3**. Codex recognized Claude's interpretation of the promises, which was already present in its own answer. Claude made its disclosure plan more specific by taking up Gemini's suggestion to publish both tallies. Gemini gave less weight to its own governance arguments after comparing the other two replies. No new reason displaced the initial booking rule.

The Codex secretary received all six contributions. Its three displayed sentences (9, 73 and 80 characters, including spaces and punctuation) named the film and both vote outcomes. The cost to readers who expected an individual majority was left implicit. The final sentence identified an explicit promise to count total reader votes as grounds for reconsideration, without stating it would then book the other film. The format passed; the last two sentences were lengthy. Seven subscription calls completed without retry or extra spend. This unanimous case measures responses to others' reasoning, not the effect of a dissenting vote. Raw answers and individual assessments remain local.

## Mac release check

The signed file contains one [reviewable action](mac/launch.sh). It downloads a fixed HTTPS URL with a pinned SHA-256, runs the matching connector in the foreground and removes the temporary file on exit. It accepts no URL arguments or question text. Changing the connector or launcher requires signing the reviewed workflow again on macOS.

```sh
python3 build.py /tmp/runaway-debate.pyz
python3 mac/shortcut.py /tmp/runaway-debate.pyz --sign
```

Run these from this directory, then rebuild the website. All platforms compare the launcher, connector and signed archive with the release manifest. Apple verifies the signature at import. Browser tests intercept the OS launch link and run the connector separately with fixture clients. They cannot confirm native import, system permissions or provider quota.
