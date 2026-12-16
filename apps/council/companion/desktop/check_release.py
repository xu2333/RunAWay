"""Fail closed before exposing an installer through the public web build."""
from pathlib import Path
import plistlib
import subprocess
import sys
import tempfile
import zipfile


def check(archive):
    if sys.platform != "darwin" or archive.name != "RunAWay-arm64.zip":
        raise ValueError("Expected a notarized Apple silicon release on macOS")
    with zipfile.ZipFile(archive) as package:
        for name in package.namelist():
            if not name.startswith(("RunAWay.app/", "__MACOSX/")) or ".." in name.split("/"):
                raise ValueError("Unexpected archive entry")
    with tempfile.TemporaryDirectory() as tmp:
        def run(*args):
            subprocess.run(args, check=True)
        run("/usr/bin/ditto", "-x", "-k", archive, tmp)
        bundle = Path(tmp)/"RunAWay.app"
        if bundle.is_symlink() or not bundle.is_dir():
            raise ValueError("Expected RunAWay.app")
        info = plistlib.loads((bundle/"Contents/Info.plist").read_bytes())
        if info["CFBundleIdentifier"] != "com.zichengxu.runaway" or info["CFBundleExecutable"] != "RunAWay":
            raise ValueError("Unexpected application")
        run("/usr/bin/lipo", bundle/"Contents/MacOS/RunAWay", "-verify_arch", "arm64")
        run("/usr/bin/codesign", "--verify", "--deep", "--strict", bundle)
        run("/usr/bin/xcrun", "stapler", "validate", bundle)
        run("/usr/sbin/spctl", "--assess", "--type", "execute", bundle)


if __name__ == "__main__":
    check(Path(sys.argv[1]).resolve())
