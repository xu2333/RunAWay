"""Build on the target Mac architecture in an isolated Python environment."""
import argparse
from importlib.metadata import distribution
import sysconfig
from pathlib import Path
import platform
import shutil
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
COMPANION = HERE.parent


def run(*args, **kwargs):
    subprocess.run(list(map(str, args)), check=True, **kwargs)


def assets(tmp):
    icons = tmp/'RunAWay.iconset'
    icons.mkdir()
    source = COMPANION.parents[1]/'mobile/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png'
    for side in (16, 32, 128, 256, 512):
        for scale, suffix in ((1, ''), (2, '@2x')):
            px = side * scale
            run('/usr/bin/sips', '-z', px, px, source, '--out', icons/f'icon_{side}x{side}{suffix}.png',
                stdout=subprocess.DEVNULL)
    run('/usr/bin/iconutil', '-c', 'icns', icons)
    notices = tmp/'Licenses'
    notices.mkdir()
    shutil.copyfile(Path(sysconfig.get_path('stdlib'))/'LICENSE.txt', notices/'Python.txt')
    cocoa = distribution('pyobjc-framework-Cocoa')
    license_path = next(f for f in cocoa.files if str(f).endswith('licenses/LICENSE.txt'))
    shutil.copyfile(cocoa.locate_file(license_path), notices/'PyObjC.txt')
    return ['--icon', tmp/'RunAWay.icns', '--add-data', str(notices)+':Licenses']


def pack(output, identity=None, profile=None):
    if not sys.platform == 'darwin' or bool(identity) != bool(profile):
        raise ValueError('Build on macOS. A release needs both Developer ID and notary profile.')
    if output.exists():
        raise FileExistsError(output)
    output.mkdir(parents=True)
    with tempfile.TemporaryDirectory() as td:
        tmp = Path(td)
        ui = tmp/'ui'
        shutil.copytree(COMPANION/'ui', ui, ignore=shutil.ignore_patterns('__pycache__'))
        shutil.copyfile(COMPANION.parents[1]/'mobile/site/style.css', ui/'style.css')
        run(sys.executable, '-m', 'PyInstaller', '--windowed', '--onedir', '--noupx',
            '--name', 'RunAWay', *assets(tmp), '--osx-bundle-identifier', 'com.zichengxu.runaway',
            '--paths', COMPANION, '--paths', COMPANION.parent, '--paths', tmp,
            '--hidden-import', 'ui', '--add-data', str(ui)+':ui', '--distpath', output,
            *(['--codesign-identity', identity] if identity else []), HERE/'launcher.py', cwd=tmp)
        bundle = output/'RunAWay.app'
        def archive(path):
            run('/usr/bin/ditto', '-c', '-k', '--keepParent', bundle, path)
        run('/usr/bin/codesign', '--verify', '--deep', '--strict', bundle)
        if profile:
            zipped = tmp/'submission.zip'
            archive(zipped)
            run('/usr/bin/xcrun', 'notarytool', 'submit', zipped, '--keychain-profile', profile, '--wait')
            run('/usr/bin/xcrun', 'stapler', 'staple', bundle)
            run('/usr/bin/xcrun', 'stapler', 'validate', bundle)
            run('/usr/sbin/spctl', '--assess', '--type', 'execute', bundle)
        prefix = 'RunAWay' if profile else 'LOCAL-ONLY'
        archive(output/f'{prefix}-{platform.machine()}.zip')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    parser.add_argument('--identity')
    parser.add_argument('--profile')
    args = parser.parse_args()
    pack(args.output.resolve(), args.identity, args.profile)
