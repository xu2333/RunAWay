"""Native client adapters for fresh subscription sessions."""
import json
import os
from pathlib import Path
import shutil
import signal
import subprocess
import tempfile

MODELS = {"codex": "gpt-6.2-sol", "claude": "claude-opus-5-5", "antigravity": "gemini-4-neon-medium"}


# Trusted catalog. Auto preserves the original model and native effort defaults.
LEVELS = ["low", "medium", "high", "xhigh", "max"]
CATALOG = {
    "codex": {
        "gpt-6.2-sol": ["GPT-6.2 Sol", LEVELS + ["ultra"]],
        "gpt-6.3-astra": ["GPT-6.3 Astra", LEVELS + ["ultra"]],
        "gpt-6.1-sol": ["GPT-6.1 Sol", LEVELS + ["ultra"]],
    },
    "claude": {
        "claude-opus-5-5": ["Opus 5.5", LEVELS],
        "sonnet": ["Sonnet", LEVELS[:3]],
    },
    "antigravity": {
        "gemini-4-neon": ["Neon", LEVELS[:4]],
        "gemini-4-carbon": ["Carbon", LEVELS[:3]],
        "gemini-helium": ["Helium", LEVELS[:4]],
        "gemini-4-hydrogen": ["Hydrogen", LEVELS[:4]],
    },
}


def resolve(provider, choice):
    options = CATALOG[provider]
    if not isinstance(choice, dict) or set(choice) != {"model", "effort"}:
        raise ValueError("请检查模型设置。")
    model, effort = choice["model"], choice["effort"]
    if model == "auto":
        model = next(iter(options))
    if not isinstance(model, str) or model not in options or effort not in ["auto", *options[model][1]]:
        raise ValueError("模型或推理强度不可用，请重新选择。")
    if provider == "antigravity":
        return model + "-" + ("medium" if effort == "auto" else effort), None
    return model, None if effort == "auto" else effort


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


def call_subscription(clients, provider, prompt, choice=None):
    env = subscription_env()
    model, effort = (MODELS[provider], None) if choice is None else resolve(provider, choice)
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
            if effort:
                args += ["-c", f'model_reasoning_effort="{effort}"']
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
                    "--disable-slash-commands", "--tools", ""]
            if effort:
                args += ["--effort", effort]
            args += ["--", prompt]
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
                expected = "claude-sonnet" if model == "sonnet" else model
                if not all(key.startswith(expected + "-") for key in data["modelUsage"]):
                    raise ValueError("unexpected Claude model")
            return data["result"]
        if str(data.get("status", "")).strip().casefold() not in {"success", "ok", "completed"}:
            raise ValueError("Antigravity session failed")
        return data["response"]
