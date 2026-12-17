"""Native client adapters for fresh subscription sessions."""
import json
import os
from pathlib import Path
import shutil
import signal
import subprocess
import tempfile

MODELS = {"codex": "gpt-6.2-sol", "claude": "claude-opus-5-5", "antigravity": "gemini-4-neon-medium"}


def find_clients():
    paths = {name: shutil.which(binary) for name, binary in
             [("codex", "codex"), ("claude", "claude"), ("antigravity", os.getenv("RUNAWAY_AGY", "agy"))]}
    if not all(paths.values()):
        raise RuntimeError("All three logged-in subscription clients must be available.")
    return paths


def subscription_env():
    env = {k: os.environ[k] for k in ("PATH", "HOME", "USER", "LOGNAME", "TMPDIR", "LANG") if k in os.environ}
    env.update(NO_COLOR="1", CLAUDE_CODE_DISABLE_AUTO_MEMORY="1", CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC="1",
               DISABLE_AUTOUPDATER="1")
    return env


def call_subscription(clients, provider, prompt):
    env = subscription_env()
    model = MODELS[provider]
    with tempfile.TemporaryDirectory(prefix="runaway-council-") as tmp:
        # A clean, empty workspace. Invoking /usr/bin/git here would prompt
        # for Xcode Command Line Tools on an otherwise stock Mac.
        git = Path(tmp) / ".git"
        (git / "objects").mkdir(parents=True)
        (git / "refs/heads").mkdir(parents=True)
        (git / "HEAD").write_text("ref: refs/heads/main\n", encoding="ascii")
        final = Path(tmp) / "final.txt"
        if provider == "codex":
            args = ["exec", "--ignore-user-config", "--ephemeral", "--skip-git-repo-check", "-m", model,
                    "--sandbox", "read-only", "--enable", "skip_host_skill_discovery"]
            for config in ('web_search="disabled"', 'approval_policy="never"', 'mcp_servers={}',
                           'memories.use_memories=false', 'memories.generate_memories=false'):
                args += ["-c", config]
            for feature in ("shell_tool shell_snapshot multi_agent multi_agent_v2 apps plugins hooks browser_use "
                            "computer_use image_generation view_image memories skill_search").split():
                args += ["--disable", feature]
            args += ["--json", "-o", str(final), "-"]
        elif provider == "claude":
            args = ["-p", "--model", model, "--output-format", "json", "--no-session-persistence",
                    "--setting-sources", "project", "--strict-mcp-config", "--mcp-config", '{"mcpServers":{}}',
                    "--disable-slash-commands", "--tools", "", "--", prompt]
        else:
            args = ["--sandbox", "--disable-slash-commands", "--output-format", "json", "--model", model,
                    "--print-timeout", "180s", "--print", prompt]
        proc = subprocess.Popen([clients[provider], *args], cwd=tmp, env=env, start_new_session=True,
                                stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        try:
            raw, _ = proc.communicate(prompt.encode() if provider == "codex" else b"", timeout=180)
        except subprocess.TimeoutExpired:
            os.killpg(proc.pid, signal.SIGKILL)
            proc.communicate()
            raise
        if proc.returncode:
            raise RuntimeError(f"{provider} exited with status {proc.returncode}")
        if provider == "codex":
            return final.read_text(encoding="utf-8")
        data = json.loads(raw)
        if provider == "claude":
            if data.get("subtype") != "success" or data.get("is_error"):
                raise ValueError("Claude session failed")
            if data.get("modelUsage") and model not in data["modelUsage"]:
                if not all(key.startswith(model + "-") for key in data["modelUsage"]):
                    raise ValueError("unexpected Claude model")
            return data["result"]
        if str(data.get("status", "")).strip().casefold() not in {"success", "ok", "completed"}:
            raise ValueError("Antigravity session failed")
        return data["response"]
