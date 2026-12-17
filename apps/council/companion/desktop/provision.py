"""Pinned vendor downloads for the Mac helper. No shell, PATH search or installers."""
from dataclasses import dataclass
import hashlib
import os
from pathlib import Path
import platform
import shutil
import subprocess
import tarfile
import tempfile

LIMIT = 480 * 1024 * 1024


@dataclass(frozen=True)
class Client:
    name: str
    filename: str
    url: str
    digest: str
    team: str
    identifier: str
    member: str = ""


def manifest(machine):
    if machine not in ("arm64", "x86_64"):
        raise ValueError("Unsupported architecture")
    arm = machine == "arm64"
    codex = f"codex-{'aarch64' if arm else 'x86_64'}-apple-darwin"
    arch = "arm64" if arm else "x64"
    return {
        "codex": Client("Codex", "codex",
            f"https://github.com/openai/codex/releases/download/rust-v0.178.0/{codex}.tar.gz",
            "a28d9ea62b56fd3a14769f045f433020f654ebc72255cb998d82b59ae0bcbbf7" if arm else
            "da66febe75ecab86284f1207544d395cd04a64f91e7dce96b147630eebe8ac49",
            "2DC432GLL2", "codex", codex),
        "claude": Client("Claude Code", "claude",
            f"https://downloads.claude.ai/claude-code-releases/2.1.346/darwin-{arch}/claude",
            "65f4f3b6c732e4207d2aec33a56242f7d56174de531c76ac7ac5af402dc62136" if arm else
            "f82a20200d901a49b42fcfba618eabcce33c6f51858f96220ab3c6634bc63fba",
            "Q6L2SF6YDW", "com.anthropic.claude-code"),
        "antigravity": Client("Antigravity", "agy",
            "https://storage.googleapis.com/antigravity-public/antigravity-cli/1.5.32-6473668667244544/"
            f"darwin-{'arm' if arm else 'x64'}/cli_mac_{arch}.tar.gz",
            "deb377d78df310c2a03dfa93092bc56f20db4152a14d9eda9f81615334a2808f3869e27b4ddc63985dcabc23e88169f5b4a73db9aa26f9b93a3a3069dca09ec6" if arm else
            "22b36c35b05a53ff6c1f5e3b9d078c9d8b868aba2d35130416baed8c66ec8d1105958cc2215453290f642bb080287da4a4858ba5ddcb94c114347c76b9212aa7",
            "EQHXZ8M8AV", "cli", "antigravity"),
    }


def verify(path, client):
    if path.is_symlink() or not path.is_file() or not os.access(path, os.X_OK):
        return False
    requirement = (f'anchor apple generic and certificate leaf[subject.OU] = "{client.team}" '
                   f'and identifier "{client.identifier}"')
    return subprocess.run(["/usr/bin/codesign", "--verify", "--strict", "-R=" + requirement,
                           str(path)], capture_output=True, timeout=60).returncode == 0


def download(url, output):
    subprocess.run(["/usr/bin/curl", "-q", "--proto", "=https", "--proto-redir", "=https",
                    "--fail", "--location", "--silent", "--max-filesize", str(LIMIT),
                    "--connect-timeout", "20", "--max-time", "900", "--output", str(output), url],
                   check=True, timeout=910, stdin=subprocess.DEVNULL)


def unpack(source, dest, client):
    checksum = hashlib.new("sha512" if len(client.digest) == 128 else "sha256")
    if not 0 < source.stat().st_size <= LIMIT:
        raise ValueError("Bad download size")
    with source.open("rb") as data:
        for block in iter(lambda: data.read(1024 * 1024), b""):
            checksum.update(block)
    if checksum.hexdigest() != client.digest:
        raise ValueError("Checksum mismatch")
    if client.member:
        with tarfile.open(source, "r:gz") as archive:
            entry = archive.getmember(client.member)
            if not entry.isfile() or not 0 < entry.size <= LIMIT:
                raise ValueError("Bad binary")
            with archive.extractfile(entry) as src, dest.open("xb") as out:
                shutil.copyfileobj(src, out)
    else:
        source.rename(dest)
    dest.chmod(0o700)


def location(root, client):
    return root / client.digest[:20] / client.filename


def prepare(root, notify, machine=None):
    paths = {}
    for key, client in manifest(machine or platform.machine()).items():
        target = location(root, client)
        notify("正在检查 " + client.name)
        if not verify(target, client):
            notify("正在下载并校验 " + client.name)
            target.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
            if target.parent.is_symlink():
                raise ValueError("Unsafe destination")
            with tempfile.TemporaryDirectory(dir=target.parent) as tmp:
                source, staged = Path(tmp)/"download", Path(tmp)/client.filename
                download(client.url, source)
                unpack(source, staged, client)
                if not verify(staged, client):
                    raise ValueError("Unexpected vendor signature")
                staged.replace(target)
        paths[key] = str(target)
    return paths
