"""Make a standalone standard-library Python application for download."""
from pathlib import Path
import shutil
import sys
import tempfile
import zipfile

HERE = Path(__file__).resolve().parent
with tempfile.TemporaryDirectory() as temp:
    root = Path(temp)
    for name in ("debate.py", "server.py", "accounts.py"):
        shutil.copyfile(HERE/name, root/name)
    shutil.copyfile(HERE.parent/"clients.py", root/"clients.py")
    shutil.copytree(HERE/"ui", root/"ui", ignore=shutil.ignore_patterns("__pycache__"))
    shutil.copyfile(HERE.parents[1]/"mobile/site/style.css", root/"ui/style.css")
    # Stable bytes on macOS and Linux so the signed launcher pins a single digest.
    (root/'__main__.py').write_bytes(b'import server\nserver.main()\n')
    with zipfile.ZipFile(sys.argv[1], 'w') as out:
        for path in sorted(root.rglob('*')):
            if path.is_file():
                info = zipfile.ZipInfo(path.relative_to(root).as_posix())
                info.create_system = 3
                info.external_attr = 0o600 << 16
                out.writestr(info, path.read_bytes())
