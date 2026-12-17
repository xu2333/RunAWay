# Mac helper for 问一圈

This local build runs alongside the earlier shortcut. Open RunAWay, choose **下载并继续** on first use and leave its window open. Choose **打开问一圈** or [connect an installed helper](https://zichengxu.com/ask.html?mac=1). Chrome opens the local pairing page. After checking plan settings, choose a secretary and allow the connection. Complete any missing sign-ins in the official clients. Closing the helper ends website access. It does not sign you out of your provider accounts.

No public Mac installer is available yet. The app embeds its Python runtime. It uses no Shortcuts actions, shell commands pasted by users, system Git installation or global package manager. On first setup it downloads three unmodified client binaries from their publishers. Allow 1.5 GB for installation. A pinned digest and vendor code signature are checked before installation. Cached clients must still match their vendor signature and identifier on restart. Each client uses its own account store. RunAWay does not read or transfer the contents of that store.

The helper uses the same local consent flow as the existing site, on a separate IPv4 loopback port (8785) with a separate session token. The only information available to the website before pairing is readiness. No model runs during setup. Supported account status cannot guarantee remaining quota or that extra usage is disabled. Review each subscription. See [Claude Code licensing and authentication](https://code.claude.com/docs/en/legal-and-compliance) before distribution. Personal sign-in must stay in the vendor client. RunAWay does not provide a shared subscription.

To uninstall, quit the helper, move its app to Trash and remove only its own cache under `~/Library/Application Support/RunAWay/clients`. Leave vendor accounts and other installations intact.

## Developer verification

Tested on Apple silicon with Python 3.14 and Xcode tools on the build machine. From the repository root, use a fresh output directory.

```sh
mac=apps/council/companion/desktop
python3.14 -m venv build/desktop-env
build/desktop-env/bin/python -m pip install -r "$mac/requirements.txt"
build/desktop-env/bin/python "$mac/package.py" build/desktop
python3 -B -m unittest discover -s apps/council
(cd apps/mobile && npm ci && npm run build && npm test)
(cd apps/mobile && node build.mjs --mac-preview)
cp build/desktop/LOCAL-ONLY-arm64.zip apps/mobile/build/mac-preview/
```

The preview output is for an isolated test server. It must never be deployed. The pairing origin stays locked to the production HTTPS origin. The browser tests use a temporary local HTTPS mapping in an isolated browser, with offline fixtures. On a Mac with the local build, open the real link above to verify pairing. Stop at the question field to avoid provider calls.

For a future release, supply the Developer ID Application identity and a Keychain notary profile using `--identity` and `--profile` with a **new** output directory. The packaging step requests [Apple notarization](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution) only in this mode. A public site build needs an explicit `RUNAWAY_MAC_RELEASE` pointing to the resulting RunAWay-arm64.zip. It validates the app identifier, architecture, code signature, stapled ticket and Gatekeeper assessment. Review the archive, licenses, privacy and distribution terms before publication. A plain site build includes no Mac app. Keep the existing launcher and connector paired when deploying the web changes separately.
