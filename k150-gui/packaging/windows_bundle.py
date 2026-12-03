"""Assemble and statically check a CPython 3.12 embeddable Windows distribution."""
import ast
from pathlib import Path
import shutil
import subprocess
import sys
from zipfile import ZIP_DEFLATED, ZipFile

SOURCES = ("app.py", "demo.py", "ember.py", "workbench.py", "firmware.py", "help_text.py", "jobs.py", "programmer.py", "k150_backend.py")
PTH = ("python312.zip", ".", "Lib/site-packages", "../app", "import site")


def assemble(embedded, work, root):
    runtime = root / "runtime"
    app = root / "app"
    with ZipFile(embedded) as archive:
        archive.extractall(runtime)
    (runtime / "python312._pth").write_text("\n".join(PTH) + "\n", encoding="ascii")
    for wheel in sorted((work / "wheels").glob("*.whl")):
        site = runtime / "Lib/site-packages"
        with ZipFile(wheel) as archive:
            for member in archive.infolist():
                if member.is_dir():
                    continue
                name = Path(member.filename)
                if name.parts[0].endswith(".data"):
                    scheme = name.parts[1]
                    if scheme in {"scripts", "headers"}:
                        continue
                    if scheme not in {"purelib", "platlib", "data"}:
                        raise ValueError(f"Unsupported wheel install path: {name}")
                    base = runtime if scheme == "data" else site
                    target = base.joinpath(*name.parts[2:])
                    target.parent.mkdir(parents=True, exist_ok=True)
                    with archive.open(member) as source, target.open("wb") as dest:
                        shutil.copyfileobj(source, dest)
                else:
                    archive.extract(member, site)
    for src in SOURCES:
        (app / src).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, app / src)
    shutil.copytree("assets/fonts", app / "assets/fonts")
    for asset in ("packaging/icon/tanta-burners-256.png", "tests/fixtures/servo-16f877a.hex"):
        target = app / asset
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(asset, target)
    shutil.copyfile("packaging/icon/tanta-burners.ico", root / "Tanta Burners.ico")
    # Explorer creates the shortcut locally, so it points at the actual extraction path.
    shortcut = r'''@echo off
setlocal
set "BURNERS_DIR=%~dp0"
powershell -NoProfile -Command "$d=$env:BURNERS_DIR; $s=(New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $d 'Tanta Burners.lnk')); $s.TargetPath=Join-Path $d 'runtime\pythonw.exe'; $s.Arguments='-X utf8 app\app.py'; $s.WorkingDirectory=$d; $s.IconLocation=(Join-Path $d 'Tanta Burners.ico'); $s.Save()"
'''
    (root / "Create shortcut.bat").write_bytes(shortcut.replace("\n","\r\n").encode("ascii"))
    for debug in (False, True):
        name = "Tanta Burners (debug).bat" if debug else "Tanta Burners.bat"
        command = (r'"%~dp0runtime\python.exe"' if debug else r'start "" "%~dp0runtime\pythonw.exe"')
        lines = ["@echo off", command + r' -X utf8 "%~dp0app\app.py" %*']
        if debug:
            lines.append("if errorlevel 1 pause")
        (root / name).write_bytes(("\r\n".join(lines) + "\r\n").encode("ascii"))


def verify(root):
    runtime = root / "runtime"
    app = root / "app"
    site = runtime / "Lib/site-packages"
    if (runtime / "python312._pth").read_text().splitlines() != list(PTH):
        raise ValueError("Unexpected isolated Python search path")
    required = [runtime / "python.exe", runtime / "pythonw.exe", runtime / "python312.dll",
                site / "PySide6/plugins/platforms/qwindows.dll", site / "serial/tools/list_ports_windows.py",
                site / "colorama/__init__.py", site / "shiboken6/Shiboken.pyd"]
    for chip in ("16f873a", "16f874a", "16f876a", "16f877a"):
        required.append(site / f"picpro/data/chip-data.d/{chip}.yml")
    for path in required:
        if not path.is_file():
            raise FileNotFoundError(path)

    # Resolve the application's direct imports against the target paths, including bytecode-only stdlib.
    with ZipFile(runtime / "python312.zip") as archive:
        stdlib = set(archive.namelist())
    modules = set()
    for src in SOURCES:
        for node in ast.walk(ast.parse((app / src).read_bytes(), src)):
            if isinstance(node, ast.ImportFrom):
                modules.add(node.module)
            elif isinstance(node, ast.Import):
                modules.update(alias.name for alias in node.names)
    for module in sorted(modules - {"sys", "math"}):  # Both are built into the Windows python312.dll.
        stem = module.replace(".", "/")
        files = [stem + ext for ext in (".py", ".pyc", ".pyd", "/__init__.py", "/__init__.pyc")]
        if not any(f in stdlib or any((d / f).is_file() for d in (app, site, runtime)) for f in files):
            raise ValueError(f"Unresolved app import: {module}")

    binaries = []
    for path in root.rglob("*"):
        if path.suffix.lower() in (".so", ".dylib"):
            raise ValueError(f"Unexpected Unix library: {path}")
        if path.suffix.lower() in (".pyd", ".dll", ".exe"):
            binaries.append(path)
    for index in range(0, len(binaries), 100):
        chunk = binaries[index:index + 100]
        types = subprocess.check_output(["file", "-b", *chunk], text=True).splitlines()
        if len(types) != len(chunk):
            raise ValueError("Incomplete file identification")
        for path, kind in zip(chunk, types):
            if "PE32+" not in kind or "x86-64" not in kind:
                raise ValueError(f"Unexpected architecture: {path}: {kind}")
    print(f"Verified {len(modules)} direct imports, isolated search path and {len(binaries)} PE32+ x86-64 binaries.")


def main():
    embedded, work = map(Path, sys.argv[1:])
    root = work / "Tanta Burners"
    assemble(embedded, work, root)
    verify(root)
    name = "Tanta-Burners-win64.zip"
    with ZipFile(work / name, "w", compression=ZIP_DEFLATED) as archive:
        for path in sorted(root.rglob("*")):
            if path.is_file():
                archive.write(path, path.relative_to(work))
    target = Path("dist") / name
    (work / name).replace(target)
    print(f"{target} ({target.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
