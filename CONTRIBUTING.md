# Contributing to RunAWay

The core objective is evidence-grounded, portable personal preferences. Preserve conditions, uncertainty, contradictions and source roles before improving entertainment or brevity.

Use Python 3.9 or newer. There are no runtime dependencies. Run every offline test with `python3 scripts/frozen_history.py tests`. This explicitly partitions current implementation tests and historical protocol/replay tests; all modules run once, in separate interpreters. Historical tests use a verified original executor snapshot, so immutable experimental hashes are not rewritten when the current runner changes. See [frozen history](benchmarks/frozen-history-v1/README.md). Try the packaged fictional example with `python3 -m runaway demo --out my-run`.

Tests and public examples must use fictional or explicitly public, licensed material. Do not submit private trajectories, resumes, model logs, credentials or screenshots of personal profiles in issues or pull requests. Prefer a small fictional reproduction of the failure. The local research workspace is not the public release tree.

## Share a trajectory pattern

Start with a decision or correction from a conversation you found valuable. [Open the contribution form](https://github.com/xu2333/RunAWay/issues/new?template=trajectory-pattern.yml) or submit a pull request. Describe the reusable rule, give a short fictional exchange that illustrates when it applies, and include an exception if it has one. Keep the original conversation on your device.

Tell us how you would like to be credited (a handle, pseudonym, or “anonymous”). When a pattern is included, its README entry links to the public example or check and names what the contributor supplied. For a joint contribution, list the names each person has agreed to publish.

New extraction behavior should retain exact source attribution and distinguish user statements, self-reports, assistant messages and editor annotations. Passing schema checks or model critique is not evidence that a prompt reproduces a person. Changes to compression should account for omitted claims and preserve relevant conditions and linked counterexamples. A smaller character count is not a token measurement or a fidelity result.

New harness bindings should preserve existing file bytes outside managed blocks, detect conflicting edits, support removal, and state whether they were tested only as file bindings or also in a real harness session. Generation tests that call a model must be explicit opt-ins and use a documented data scope. CI makes no model calls and needs no provider credentials.

The CI workflow follows the official [setup-python documentation](https://github.com/actions/setup-python/blob/main/docs/advanced-usage.md). It runs unit tests and an installed-package offline demo on Linux and macOS. Windows is not currently a verified platform. A workflow included in source has not run on GitHub until the repository is published and its run completes.

### Before publishing

Install [Gitleaks 8.30.1](https://github.com/gitleaks/gitleaks/releases/tag/v8.30.1) and use your own GitHub noreply address. With Git 2.36+ run the installer from a reviewed checkout.

```sh
python3 -I scripts/install_privacy_gate.py --gitleaks "$(command -v gitleaks)" --email YOUR_ID+YOUR_NAME@users.noreply.github.com
git config --get core.hooksPath
git config --get user.email
```

The installer makes a private copy of the checker and scanner. It adds conditional Git configuration for the canonical RunAWay GitHub URLs, including future clones. Check for existing hooks first, since hooksPath selects one directory. Local settings can override the defaults. Rerun after reviewing updates. Each regular Git push scans all outgoing snapshots, commit and tag metadata, and nested ZIP packages locally. Unreadable inputs or scanner failure stop the push. Investigate the reported content hash locally. Never paste a flagged value into an issue.

For PR text, summaries or release attachments outside Git, run `python3 -I scripts/privacy_gate.py --files FILE ...` with Gitleaks on PATH before upload. Hooks cannot control web uploads, direct API writes, forks, unconfigured machines or deliberate bypasses. Review for identifying context, especially free text and media. Publish only reviewed public derivatives.
