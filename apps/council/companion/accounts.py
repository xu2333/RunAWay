"""Native login only. Never return CLI output, profile data or OAuth URLs to the site."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor

from clients import subscription_env

STATUS = {"codex": ["login", "status"], "claude": ["auth", "status", "--json"],
          "antigravity": ["login", "--status"]}
LOGIN = {"codex": ["login"], "claude": ["auth", "login", "--claudeai"],
         "antigravity": ["login"]}


def clients():
    def find(name):
        binary = shutil.which(name)
        if not binary and "/" not in name:
            binary = shutil.which(str(Path.home()/".local/bin"/name))
        if not binary and name == "codex":
            binary = shutil.which("/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex")
        return os.path.abspath(binary) if binary else None
    return {"codex": find("codex"), "claude": find("claude"),
            "antigravity": find(os.getenv("RUNAWAY_AGY", "agy"))}


def check(name, binary):
    if not binary:
        return "missing"
    try:
        with tempfile.TemporaryDirectory() as cwd:
            result = subprocess.run([binary, *STATUS[name]], cwd=cwd, env=subscription_env(),
                                    stdin=subprocess.DEVNULL, capture_output=True, timeout=12)
        if result.returncode:
            return "signedOut" if result.returncode == 1 else "unknown"
        if name == "claude":
            data = json.loads(result.stdout)
            if not data.get("loggedIn"):
                return "signedOut"
            valid = (data.get("authMethod") == "claude.ai" and data.get("apiProvider") == "firstParty"
                     and str(data.get("subscriptionType")).lower() in {"pro", "max", "ultra", "team", "enterprise"})
        else:
            text = (result.stdout + result.stderr).decode(errors="replace").lower()
            marker = "logged in using chatgpt" if name == "codex" else "(google oauth)"
            valid = marker in text and not any(x in text for x in ("api key", "api_key", "google cloud", "access token"))
        return "ready" if valid else "unsupported"
    except (ValueError, OSError, subprocess.TimeoutExpired, AttributeError):
        return "unknown"


def inspect(paths):
    with ThreadPoolExecutor(max_workers=3) as pool:
        pending = {name: pool.submit(check, name, paths[name]) for name in STATUS}
        return {name: f.result() for name, f in pending.items()}


def sign_in(name, binary):
    # The native client opens its own browser. Manual fallback stays in the terminal.
    try:
        with tempfile.TemporaryDirectory() as cwd:
            proc = subprocess.run([binary, *LOGIN[name]], cwd=cwd, env=subscription_env(),
                                  stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                                  stderr=subprocess.DEVNULL, timeout=180)
            return proc.returncode == 0
    except (OSError, subprocess.TimeoutExpired):
        return False
