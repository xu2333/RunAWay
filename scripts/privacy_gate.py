"""Offline publication check. Never echo matching text, filenames or ref names."""
import argparse
import hashlib
import io
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import zipfile

# Exact synthetic metric fixtures and archived runner sources with legacy private paths.
# Content is still scanned. No path-based exceptions for experimental archives.
REVIEWED_MEMBERS = {
    '0eb956ef2765628b8864042eae6cbe406fbf35a59c457888297a9c1eef5a0765',
    '10607f2abd7cde6939be00d3fcecb5ad93035ab8a5a32ae6c49ffc9662138bc2',
    '12fa7210c2301aa645021528cca3f5f07e5f71204cbbca9322f5e2a2afa86af9',
    '2d5f4c89efad85b4169794fde994f603fc0901c03d0ae2d0781b0a1447859e8c',
    '494485660a5e3437304a0c5a0bc15c4b7975f84fcf2150151d3ac3181f0c92ec',
    '4b42bf2cda446cf4ae577850a0845badfd157bda6e97499a3a759c500fc7db3b',
    '5e2ff5f3222e51a7f98924284ee7b5544dfcf0a0eaad21fb3e91d9fc044b0812',
    '64ece644fae49ab8e946ac0f10fa127d9526fadf0ffdb90e906fc566f8802dfd',
    '709688053371fea11fe0ab67536436159fdea70d333be6454c161507dcdd6cc3',
    '75ed55362d0d13751d5793ae7da52fb5b06eba94da72a1ed6e2d4baa4bfe198e',
    '817e5bb6e32061bd5e3ac243b36b7c2384998badfbd5cea6d9c1bcc398c83d49',
    '86c26cdedcd9ae73507b89a3829dc6e6c0657d9223d7635aa734544776b8bfda',
    '90dbabade26db4d442a4f9c9ab949b035b2d715e8b6bf2c0eb12683196679632',
    'b6b908fb5f8b9729fac8b90f7fe4ee47a2cf556de260a7c1b2d8adda0ff45ae9',
    'b7ad9fcb6e0f8ccb5cd7f7d98c6acecc112e614343ad84dc36dd8b6be61cd902',
    'b7d6991c3fba5cde5ee8fc75624d8a9118b50c180ebb29eca89e59d18f9512ce',
    'd1b37cbb2f2c00a4484e0f39baad60129222f31c1f17b7b23a2440c1c41d7164',
    'e9353147bdab6bd9a12b006a674594b96347ad707c233e88367d74ca930c1461',
    '640c1a776d203eb3bffd1134c033c62c90b404e0113e82ac9ceb68a77790a57b',
    'd4b0f97b6eb82f45d053d1f08f50f3b188bc64e95266981e9f03c7e4588f7932',
}
# Audited generic-api-key matches on tokenizer/file digests and token accounting prose.
REVIEWED_LINES = {
    '242a0bd76c16fadbf62fb471315a0743eecb8871d8fa8fd7b55004daaaa07028',
    '5b39a61929b38dd2207b3692d486771a87069adf49f7cf2565d933176fe4d672',
    '768a3ab90f41f51d4c14378e0e695f13de73ae5af1150b360033dc9cd1956cf4',
    '92560d9bc34e17718c05e3f3569a41929efb44539f6c76fa1265608913a19a55',
    '9e3e3a9367f035cba72b0ba1673612e71393271b7d6365913faf8e42acb61a85',
    'a52b9e67c0ee193003af1016bffdf8b1b495f9a467c058db9c7cb4db9701dca1',
    'a6e39f50af41cd04fbcb6172d30e335e7100a4ba2f9a488191182c33b4bce0e5',
    'b9280bf1c20c7a96e2721945bf1a8117ef3f889c00917951beff5d46ddfa82a8',
}
PRIVATE = re.compile(r'(?i)(?:^|/)(?:runs|\.ssh|\.aws|\.codex|\.claude|\.gemini|\.env(?:\..*)?|\.netrc|\.npmrc|\.git-credentials|id_(?:rsa|dsa|ecdsa|ed25519)|credentials[^/]*|(?:auth|cookies|conversations|sessions?)\.(?:jsonl?|txt)|[^/]*\.(?:pem|key|p12|pfx|keystore|jks|session)|[^/]*\.private(?:\.[^/]*)?)(?:/|$)')
CHECKS = {
    'home path': rb'(?i)(?:/(?:Users|home)/|[a-z]:\\+Users\\+)[\w.-]+',
    'private key': rb'-----BEGIN (?:[A-Z0-9 -]+ )?PRIVATE KEY(?: BLOCK)?-----',
    'credential': rb'(?:sk-[\w-]{22,}|AIza[\w-]{35}|gh[pousr]_[a-zA-Z0-9]{30,}|github_pat_[\w]{38,}|ya29\.[\w-]{22,}|(?:AKIA|ASIA)[0-9A-Z]{16}|xox[baprs]-[\w-]{16,}|eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{8,})',
    'secret field': rb"""(?i)(?:bearer\s+|(?:api[_-]?key|client[_-]?secret|access[_-]?token|refresh[_-]?token|session[_-]?token|auth[_-]?token|password|private[_-]?key|secret[_-]?key)["']?\s*[:=]\s*["']?)(?!local-fake-test["'])[a-z0-9_\-+/.]{10,}""",
    'personal field': rb"""(?i)["'](?:phone_number|home_address|billing_address|ssn|personal_email|conversation_id|session_id)["']\s*:\s*["'][^"']{6,}["']""",
}
CHECKS = {k: re.compile(v) for k, v in CHECKS.items()}
EMAIL = re.compile(rb'(?i)\b[\w.%+-]{1,64}@([a-z0-9.-]{1,128}\.[a-z]{2,})\b')
SAFE_DOMAINS = {b'users.noreply.github.com', b'noreply.github.com', b'example.org', b'example.com', b'example.net'}
MAX_FILE = 32 * 1024**2


def sha(data):
    return hashlib.sha256(data).hexdigest()


def git(*args, data=None):
    return subprocess.run(['git', '--no-replace-objects', *args], input=data, check=True,
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE).stdout


class Scan:
    def __init__(self, root):
        self.root = root
        self.total = 0
        self.count = 0
        self.seen = set()
        self.flags = set()

    def text(self, data, label):
        for kind, pattern in CHECKS.items():
            if pattern.search(data):
                self.flags.add((kind, label))
        for m in EMAIL.finditer(data) if b"@" in data else ():
            if m[1].lower() not in SAFE_DOMAINS and m[1].lower() not in (b'2x.png', b'3x.png'):
                self.flags.add(('personal email', label))

    def add(self, name, data, depth=0):
        self.count += 1
        self.total += len(data)
        if depth > 6 or self.count > 24000 or self.total > 350 * 1024**2 or len(data) > MAX_FILE:
            raise ValueError('size')
        key = sha(data)
        label = key[:12]
        self.text(name.encode(), label)
        if PRIVATE.search(name.replace('\\', '/')) and not (depth and key in REVIEWED_MEMBERS):
            self.flags.add(('private filename', label))
        if name.lower().endswith(('.zip', '.pyz', '.whl', '.jar', '.apk')) and not zipfile.is_zipfile(io.BytesIO(data)):
            raise ValueError('unreadable archive')
        if key in self.seen:
            return
        self.seen.add(key)
        if data.startswith((b'\x1f\x8b', b'7z\xbc\xaf', b'Rar!', b'BZh', b'\xfd7zXZ')) or data[257:262] == b'ustar':
            raise ValueError('unsupported archive')
        if zipfile.is_zipfile(io.BytesIO(data)):
            with zipfile.ZipFile(io.BytesIO(data)) as archive:
                for item in archive.infolist():
                    if item.file_size > MAX_FILE or item.flag_bits & 1:
                        raise ValueError('archive member')
                    if not item.is_dir():
                        with archive.open(item) as src:
                            self.add(item.filename, src.read(MAX_FILE+1), depth+1)
            # Check comments and uncompressed launcher code as well.
            self.text(archive.comment, label)
            for item in archive.infolist():
                self.text(item.comment, label)
            data = data[:min(i.header_offset for i in archive.infolist())] if archive.infolist() else b''
        if data.startswith((b'\xff\xfe', b'\xfe\xff')):
            data = data.decode('utf-16').encode()
        self.text(data.replace(b'\\/', b'/'), label)
        (self.root / (key+'.txt')).write_bytes(data)

    def gitleaks(self, binary):
        report = self.root.parent / 'findings.json'
        env = {k: v for k, v in os.environ.items() if k in ('PATH', 'HOME', 'LANG', 'TMPDIR')}
        proc = subprocess.run([binary, 'dir', 'payload', '--redact=100', '--no-banner',
                               '--report-format=json', '--report-path='+str(report)],
                              cwd=self.root.parent, env=env, capture_output=True, timeout=120)
        if proc.returncode not in (0, 1) or not report.is_file():
            raise ValueError('scanner')
        hits = json.loads(report.read_text())
        if bool(hits) != bool(proc.returncode):
            raise ValueError('scanner result')
        for hit in hits:
            path = self.root / Path(hit['File']).name
            line = path.read_bytes().split(b'\n')[hit['StartLine']-1].strip()
            if (hit['RuleID'] == 'generic-api-key' and hit['StartLine'] == hit['EndLine']
                    and sha(line) in REVIEWED_LINES):
                continue
            self.flags.add(('gitleaks '+hit['RuleID'], path.stem[:12]))


def trees(scan, commits):
    names = {}
    for commit in commits:
        for row in git('ls-tree', '-rz', commit).split(b'\0'):
            if row:
                meta, name = row.split(b'\t', 1)
                mode, kind, oid = meta.split()
                if kind != b'blob':
                    raise ValueError('submodule')
                names.setdefault(oid, set()).add(name.decode())
    with subprocess.Popen(['git', '--no-replace-objects', 'cat-file', '--batch'],
                          stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL) as proc:
        try:
            for oid, paths in names.items():
                proc.stdin.write(oid + b'\n')
                proc.stdin.flush()
                actual, kind, n = proc.stdout.readline().split()
                if actual != oid or kind != b'blob' or int(n) > MAX_FILE:
                    raise ValueError('invalid blob')
                data = proc.stdout.read(int(n))
                if len(data) != int(n) or proc.stdout.read(1) != b'\n':
                    raise ValueError('short read')
                for name in paths:
                    scan.add(name, data)
            proc.stdin.close()
            if proc.wait():
                raise ValueError('git error')
        finally:
            if proc.poll() is None:
                proc.kill()


def push(scan, remote, lines):
    tips, exclude = [], []
    for line in lines:
        local, oid, target, old = line.split()
        if not oid.strip('0'):
            continue
        scan.text(target.encode(), 'ref')
        while git('cat-file', '-t', oid).strip() == b'tag':
            tag = git('cat-file', 'tag', oid)
            scan.add('tag', tag)
            oid = tag.splitlines()[0].split()[1].decode()
        if git('cat-file', '-t', oid).strip() != b'commit':
            raise ValueError('non commit')
        tips.append(oid)
        if old.strip('0'):
            exclude.append('^'+old)
    if not tips:
        return
    refs = git('for-each-ref', '--format=^%(objectname)', 'refs/remotes/'+remote+'/').decode().splitlines()
    outgoing = git('rev-list', '--stdin', data='\n'.join(tips+exclude+refs).encode()).decode().splitlines()
    for oid in outgoing:
        scan.add('commit', git('cat-file', 'commit', oid))
    trees(scan, set(tips+outgoing))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--gitleaks', default='gitleaks')
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--pre-push', metavar='REMOTE')
    mode.add_argument('--tree', metavar='REV')
    mode.add_argument('--files', nargs='+')
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)/'payload'
        root.mkdir()
        scan = Scan(root)
        if args.pre_push:
            push(scan, args.pre_push, sys.stdin)
        elif args.tree:
            trees(scan, [args.tree])
        else:
            for name in args.files:
                p = Path(name)
                if p.is_symlink() or not p.is_file() or p.stat().st_size > MAX_FILE:
                    raise ValueError('file')
                scan.add(p.name, p.read_bytes())
        if scan.count:
            scan.gitleaks(args.gitleaks)
        for kind, label in sorted(scan.flags)[:24]:
            print('Blocked', kind, 'content SHA256 prefix', label, file=sys.stderr)
        if scan.flags:
            return 1
        print('Privacy check passed for', len(scan.seen), 'unique objects including archive members.')
        return 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    except Exception as error:
        print('Publication blocked. Incomplete privacy check ('+type(error).__name__+').', file=sys.stderr)
        sys.exit(2)
