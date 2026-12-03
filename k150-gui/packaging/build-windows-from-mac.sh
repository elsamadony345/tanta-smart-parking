#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
test "$(uname -s)" = Darwin || { echo "Run this script on macOS."; exit 1; }

python=.venv/bin/python
[ -x "$python" ] || python3 -m venv .venv
cache=build/windows/cache
mkdir -p "$cache" dist
work=$(mktemp -d "$PWD/build/windows/build.XXXXXX")
trap 'rm -rf "$work"' EXIT
name=python-3.12.10-embed-amd64.zip
# SHA2_256 from messageSignature.messageDigest in python.org's $name.sigstore.
digest=4acbed6dd1c744b0376e3b1cf57ce906f9dc9e95e68824584c8099a63025a3c3
check_python() {
    printf '%s  %s\n' "$digest" "$1" | shasum -a 256 -c -
}
if [ ! -f "$cache/$name" ] || ! check_python "$cache/$name"; then
    curl -fL --retry 3 "https://www.python.org/ftp/python/3.12.10/$name" -o "$work/$name"
    check_python "$work/$name"
    mv "$work/$name" "$cache/$name"
fi

# pip evaluates platform_system markers on the Mac host. Typer requires colorama on Windows.
download_wheels() {
    "$python" -m pip download --platform win_amd64 --python-version 3.12 --implementation cp \
        --abi cp312 --only-binary=:all: --find-links "$cache" -r requirements.txt colorama -d "$work/wheels" "$@"
}
if ! download_wheels --no-index > "$work/cached.log" 2>&1; then
    download_wheels
    cp "$work"/wheels/*.whl "$cache/"
fi
"$python" packaging/windows_bundle.py "$cache/$name" "$work"
