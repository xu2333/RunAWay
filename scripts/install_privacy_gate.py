"""Install a reviewed local hook copy, scoped to this GitHub remote, not other repos."""
import argparse
from pathlib import Path
import re
import shlex
import shutil
import subprocess
import sys

URLS = ('https://github.com/xu2333/RunAWay', 'git@' 'github.com:xu2333/RunAWay',
        'ssh://git@' 'github.com/xu2333/RunAWay')


def install(root, binary, email):
    if not re.fullmatch(r'[A-Za-z0-9+_.-]+@users\.noreply\.github\.com', email):
        raise SystemExit('Use your GitHub noreply address.')
    root = root.expanduser().resolve()
    root.mkdir(mode=0o700, parents=True, exist_ok=True)
    if root.stat().st_mode & 0o077:
        raise SystemExit('Choose a private installation directory.')
    hooks = root/'hooks'
    hooks.mkdir(exist_ok=True)
    config = str(root/'config')
    gate = root/'privacy_gate.py'
    shutil.copyfile(Path(__file__).with_name(gate.name), gate)
    scanner = root/'gitleaks'
    if binary.resolve() != scanner:
        shutil.copyfile(binary, scanner)
    scanner.chmod(0o700)
    command = [sys.executable, '-I', str(gate), '--gitleaks', str(scanner), '--pre-push']
    script = hooks/'pre-push'
    script.write_text('#!/bin/sh\nexec '+shlex.join(command)+' "$1"\n')
    script.chmod(0o700)
    for key, value in [('core.hooksPath',str(hooks)), ('user.email',email)]:
        subprocess.run(['git','config','--file',config,key,value],check=True)
    for url in URLS:
        for suffix in ('', '.git', '/', '.git/'):
            key = 'includeIf.hasconfig:remote.*.url:'+url+suffix+'.path'
            subprocess.run(['git','config','--global','--fixed-value','--replace-all',key,config,config],check=True)
    print('Installed for RunAWay GitHub remotes. Check for local overrides with git config --get core.hooksPath.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dir', type=Path, default=Path.home()/'.config'/'runaway-privacy')
    parser.add_argument('--gitleaks', type=Path, required=True)
    parser.add_argument('--email', required=True)
    args = parser.parse_args()
    install(args.dir, args.gitleaks, args.email)
