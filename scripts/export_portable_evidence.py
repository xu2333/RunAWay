"""Derive the public replay from the sealed synthetic archive. Never edit the input."""
import hashlib
import json
from pathlib import Path
import sys
import zipfile


def sha(data):
    return hashlib.sha256(data).hexdigest()


def export(source, dest):
    if source.resolve() == dest.resolve() or sha(source.read_bytes()) != '0b5db015721bea44aab0e1834ee0b7deec0e15862954a231fa85875f0ae800e9':
        raise ValueError('Expected the sealed input and a separate output')
    base = 'end-to-end-taste/'
    with zipfile.ZipFile(source) as z:
        files = {name[len(base):]: z.read(name) for name in z.namelist()}
    manifest = json.loads(files['manifest.json'])
    if manifest != {k: sha(v) for k, v in files.items() if k != 'manifest.json'}:
        raise ValueError('Input manifest mismatch')
    proposal = 'frozen/proposal.json'
    data = json.loads(files[proposal])
    original_id = data.pop('id')
    canonical = json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(',', ':'))
    if sha(canonical.encode()) != original_id:
        raise ValueError('Invalid original proposal')
    raw = files[proposal]
    files[proposal] = raw.replace(json.dumps(data['directory']).encode(), b'"./frozen"')
    assert json.loads(files[proposal]) == dict(data, id=original_id, directory='./frozen')
    # Keep the historical ID for ledger links. Pin the entire redacted proposal,
    # including that ID, instead of pretending the original path can be recovered.
    old = next(line for line in files['verify.py'].splitlines() if b'Proposal binding changed' in line)
    new = (f"    # Public derivative. Historical ID retained, machine directory removed.\n"
           f"    et.require(et.sha(frozen / 'proposal.json') == '{sha(files[proposal])}', "
           "'Public proposal binding changed')")
    files['verify.py'] = files['verify.py'].replace(old, new.encode())
    for name in (proposal, 'verify.py'):
        files['manifest.json'] = files['manifest.json'].replace(manifest[name].encode(), sha(files[name]).encode())
    with zipfile.ZipFile(dest, 'w') as z:
        for name, body in files.items():
            info = zipfile.ZipInfo(base + name)
            info.create_system = 3
            info.external_attr = 0o600 << 16
            z.writestr(info, body, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)


if __name__ == '__main__':
    export(*map(Path, sys.argv[1:]))
