#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
test "$(uname -s)" = Darwin || { echo "Run this script on macOS."; exit 1; }
export PYINSTALLER_CONFIG_DIR="$PWD/build/cache"
python=.venv/bin/python
[ -x "$python" ] || python3 -m venv .venv
"$python" -m pip install -r requirements.txt 'PyInstaller>=6.17,<7'
"$python" -m PyInstaller --noconfirm packaging/k150.spec
