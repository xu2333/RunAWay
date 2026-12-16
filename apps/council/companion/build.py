"""Make a standalone standard-library Python application for download."""
from pathlib import Path
import shutil
import sys
import tempfile
import zipapp

HERE = Path(__file__).resolve().parent
with tempfile.TemporaryDirectory() as temp:
    root = Path(temp)
    for name in ("debate.py", "server.py", "accounts.py"):
        shutil.copyfile(HERE/name, root/name)
    shutil.copyfile(HERE.parent/"clients.py", root/"clients.py")
    shutil.copytree(HERE/"ui", root/"ui", ignore=shutil.ignore_patterns("__pycache__"))
    shutil.copyfile(HERE.parents[1]/"mobile/site/style.css", root/"ui/style.css")
    zipapp.create_archive(root, sys.argv[1], main="server:main", compressed=True)
