# RunAWay

**Your taste, to go.** 把真实对话中的选择、条件和例外，变成带得走的 prompt。

**[从 zichengxu.com 开始 · Use RunAWay](https://zichengxu.com/)**　贴入一段对话，把网页给的提炼请求发到平时用的 ChatGPT 或 Claude，再把回复贴回来拿短卡。全程无需 API key。发现一条别人也能用的判断或协作规则？成卡后点「导出或分享」，选「贡献一条规则」，用虚构例子投稿。收录后，我们会按你选的名字记入[轨迹贡献榜](#trajectory-credits)。原始对话留在你手里。

Paste a conversation, send the extraction request in your usual ChatGPT or Claude chat, then paste its reply back. No API key needed. To share a useful pattern, open the contribution form from your finished card. Accepted patterns are credited below.

Experimental: **real-person fidelity is unverified**. A prompt is a revisable hypothesis about your preferences, not an identity or permission to act.

**[问一圈 · Ask three models](https://zichengxu.com/#ask)**　输入自己的问题，在本机助手里选择秘书。三家独立作答、互读初答并回应，再由秘书用三句话总结。首次使用需启动本机助手，并登录 Codex、Claude Code 和 Antigravity CLI。[安装与用量](apps/council/companion/README.md)

## Run the web app locally (Node.js 22+)

```sh
git clone https://github.com/xu2333/RunAWay.git
cd RunAWay/apps/mobile
npm ci
npm run build
python3 -m http.server 8080 --bind 127.0.0.1 --directory site-dist
```

Open **http://127.0.0.1:8080**:

1. Paste a real conversation, including your corrections and who said what.
2. Copy the extraction request to an LLM you already use, then bring back its JSON.
3. Review the evidence, conditions and unknowns. Copy the resulting prompt into a new Codex or Claude Code session, or use the [project-file setup](QUICKSTART.md#attach-to-a-project).

The browser does not automatically scan or upload your history. Sending the request to your chosen model is your own explicit step. Keep private archives private.

<a id="trajectory-credits"></a>

## Trajectory credits · 轨迹贡献榜

| Contributor | Pattern contributed | Evidence |
| --- | --- | --- |
| [@xu2333](https://github.com/xu2333) | Multi-agent handoff. A workstream flags a blocker as it arises. The coordinator brings the choice to the user and carries their decision back to that workstream. | [Extraction and three-client handoff](docs/collaboration-extraction-pilot.md) |

Have a conversation that taught your agent how to work with you? [Contribute the pattern using a fictional example](CONTRIBUTING.md#share-a-trajectory-pattern).

[What has actually been shown](RESULTS.md) · [Full guide](QUICKSTART.md) · [Contributing](CONTRIBUTING.md) · [MIT License](LICENSE)
