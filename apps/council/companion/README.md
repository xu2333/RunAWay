# Ask three models from RunAWay

Open [问一圈](https://zichengxu.com/#ask) on the computer where you use your subscriptions.

1. On macOS or Linux, install Git and Python 3.9 or later. Check that you can start and sign in to `codex`, `claude` and `agy` in your terminal. If Antigravity is installed outside PATH, set `RUNAWAY_AGY` to the executable's path.
2. Download the [local companion](https://zichengxu.com/runaway-debate.pyz) once and run `python3 ~/Downloads/runaway-debate.pyz`. Leave this terminal open while using the site. Ctrl+C closes it.
3. Enter your question on the site and click **连接本机**. In the local tab choose a secretary and click **开始讨论**. Expand either round below the conclusion to inspect the three replies. Refreshing this tab reads the same job.

The question travels directly between the official browser tab and the loopback tab in a browser message. The site sends no question to GitHub Pages. The local service binds only to 127.0.0.1:8784. A local confirmation starts up to seven native CLI requests: the three independent answers in parallel, three responses in parallel after everyone has seen all first answers, then one final call to the chosen secretary with both rounds. Each call gets a fresh project and a 180-second limit. The fixed model choices are GPT-6.2 Sol, Claude Opus 5.5 and Gemini 4 Neon Medium. Your account must have access to the corresponding model. For included-only use, disable extra usage in each provider account first. No API keys are requested. The companion does not retry failed calls.

Up to eight discussions are held in local service memory. Restarting clears them; provider clients may keep their own records. A failed round preserves earlier completed rounds. A secretary reply outside the requested three-part format is displayed with a notice. If the local page cannot open, return to the original tab, start the companion and retry the connection; your question stays in the original tab. Browsers must allow a new tab. On a phone, loopback would point to that phone; use your signed-in desktop.

To build from source, run `python3 apps/council/companion/build.py runaway-debate.pyz`. The browser integration test downloads the same package and exercises the actual CLI adapters with three offline executables. It checks independent inputs, peer visibility, all six inputs to the secretary, the three-line result, refresh without repeat billing and denial of a cross-origin start.
