"""Find already-installed signed Mac clients. Never download or install them."""
from dataclasses import dataclass
import os
from pathlib import Path
import shutil
import subprocess


@dataclass(frozen=True)
class Client:
    name: str
    filename: str
    team: str
    identifier: str


CLIENTS = {
    "codex": Client("Codex", "codex", "2DC432GLL2", "codex"),
    "claude": Client("Claude Code", "claude", "Q6L2SF6YDW", "com.anthropic.claude-code"),
    "antigravity": Client("Antigravity", "agy", "EQHXZ8M8AV", "cli"),
}


def verify(path, client):
    if path.is_symlink() or not path.is_file() or not os.access(path, os.X_OK):
        return False
    requirement = (f'anchor apple generic and certificate leaf[subject.OU] = "{client.team}" '
                   f'and identifier "{client.identifier}"')
    return subprocess.run(["/usr/bin/codesign", "--verify", "--strict", "-R=" + requirement,
                           str(path)], capture_output=True, timeout=60).returncode == 0


def candidates(root, client):
    name = client.filename
    home = Path.home()
    found = shutil.which(name)
    if found:
        yield Path(found)
    for directory in (home/'.local/bin', Path('/opt/homebrew/bin'), Path('/usr/local/bin')):
        yield directory/name
    if name == 'codex':
        for base in (Path('/Applications'), home/'Applications'):
            yield base/'ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex'
            yield base/'Codex.app/Contents/Resources/codex'
    if name == 'agy':
        yield home/'.antigravity/antigravity/bin/agy'
        yield home/'.antigravity/bin/agy'
    # Previous helper releases may have left a signed copy on this Mac.
    yield from sorted(root.glob('*/'+name))


def find(root, client):
    seen = set()
    for path in candidates(root, client):
        try:
            binary = path.resolve(strict=True)
            if binary not in seen and verify(binary, client):
                return str(binary)
            seen.add(binary)
        except (OSError, RuntimeError, subprocess.TimeoutExpired):
            continue
    return None


def prepare(root, notify):
    paths = {}
    for key, client in CLIENTS.items():
        notify("正在查找 " + client.name)
        paths[key] = find(root, client)
    return paths
