"""Build the public Mac shortcut using Apple's local signing tool."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import plistlib
import subprocess
import tempfile

HERE = Path(__file__).resolve().parent


def workflow(digest):
    script = (HERE/'launch.sh').read_text().replace('CONNECTOR_SHA256', digest)
    return plistlib.dumps({
        'WFWorkflowName': 'RunAWay',
        'WFWorkflowClientVersion': '2600',
        'WFWorkflowMinimumClientVersion': 900,
        'WFWorkflowMinimumClientVersionString': '900',
        'WFWorkflowTypes': [],
        'WFWorkflowInputContentItemClasses': [],
        'WFWorkflowActions': [{
            'WFWorkflowActionIdentifier': 'is.workflow.actions.runshellscript',
            'WFWorkflowActionParameters': {'Shell': '/bin/zsh', 'Script': script},
        }],
    }, fmt=plistlib.FMT_BINARY)


def build(connector, sign=False):
    sha = sha256(connector.read_bytes()).hexdigest()
    content = workflow(sha)
    package = HERE/'RunAWay.shortcut'
    lock = HERE/'release.json'
    if sign:
        with tempfile.TemporaryDirectory() as temp:
            source = Path(temp)/'RunAWay.shortcut'
            source.write_bytes(content)
            dest = Path(temp)/'signed.shortcut'
            subprocess.run(['/usr/bin/shortcuts', 'sign', '--mode', 'anyone',
                            '--input', source, '--output', dest], check=True)
            package.write_bytes(dest.read_bytes())
    signed = package.read_bytes()
    state = {'connector': sha, 'workflow': sha256(content).hexdigest(), 'signed': sha256(signed).hexdigest()}
    if not signed.startswith(b'AEA1'):
        raise ValueError('Missing Apple archive')
    if sign:
        lock.write_text(json.dumps(state, indent=2)+'\n')
    elif json.loads(lock.read_text()) != state:
        raise ValueError('Review launcher and connector, then sign a matching shortcut before release.')
    return signed


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('connector', type=Path)
    parser.add_argument('--sign', action='store_true')
    args = parser.parse_args()
    build(args.connector, args.sign)
