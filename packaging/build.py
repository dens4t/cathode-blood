"""Build and smoke-test a portable archive on a matching GitHub runner."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
from urllib.request import urlopen

VERSION = "0.0.24"
CHECKSUMS = {
    "linux-x86_64": "e17a873659d8efbc8b772a50fdfda5d4caa34918f03d69b7bbc519028aceda94",
    "linux-arm64": "668b100fa33ad18a6ecd06977bf758c0c24eccdcdf2ea8f813d37d83c7f483d9",
    "macos-arm64": "092cfc0b1a1b47b59e237d0ccf419a0c39ccc57e2f88b348fea947490574fac7",
    "windows-x86_64": "4ccd1918b849cb54553112a2b00e8241a4e9b2b5f195dd6adef20937a86e1ab2",
}
TARGET = sys.argv[1]
if TARGET not in {"linux-x64", "linux-arm64", "macos-x64", "macos-arm64", "windows-x64", "windows-arm64"}:
    raise ValueError("Unsupported build target")
OS, ARCH = TARGET.split("-")
WINDOWS = OS == "windows"
EXT = ".exe" if WINDOWS else ""
OUTPUT = Path("release") / ("cathode-blood-" + TARGET)


def run(*args, **kwargs):
    subprocess.run(args, check=True, **kwargs)


def compiler(directory):
    host = {"windows": "windows-x86_64", "macos": "macos-arm64"}.get(OS, TARGET.replace("x64", "x86_64"))
    suffix = "zip" if WINDOWS else "tar.gz"
    name = f"blood-{VERSION}-{host}.{suffix}"
    archive = directory / name
    url = f"https://github.com/anomalyco/blood/releases/download/v{VERSION}/{name}"
    run("curl", "-fsSL", "--retry", "3", url, "-o", archive)
    with archive.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != CHECKSUMS[host]:
            raise ValueError("Blood toolchain checksum mismatch")
    run("tar", "-xf", archive, "-C", directory)
    os.environ["BLOOD_STD_STORE"] = str(next(directory.rglob("std-store")))
    os.environ["BLOOD_CPU"] = "x86-64" if ARCH == "x64" else "generic"
    if OS == "linux":
        # Keep packages compatible with glibc 2.34 and 2.35.
        os.environ["BLOOD_NO_RELR"] = "1"
    return next(directory.rglob("blood" + EXT))


def smoke_test(server, catalog):
    playlist = b"#EXTM3U\n#EXTINF:-1,Test\nhttps://example.org/test.m3u8\n"
    result = subprocess.check_output([catalog], input=playlist, timeout=30)
    assert json.loads(result)["channels"][0]["name"] == "Test"
    process = subprocess.Popen([server], stdout=subprocess.PIPE, text=True,
                               env={**os.environ, "LISTEN": "127.0.0.1:0"})
    try:
        url = process.stdout.readline().strip().split()[-1]
        with urlopen(url + "index.html", timeout=10) as response:
            assert b"Cathode" in response.read()
        with urlopen(url + "app.js", timeout=10) as script:
            assert "javascript" in script.headers["Content-Type"]
        with urlopen(url + "cgi-bin/catalog", data=playlist, timeout=30) as response:
            assert json.load(response) == json.loads(result)
    finally:
        process.terminate()
        process.wait(timeout=10)


def build():
    dist = OUTPUT / "dist"
    catalog = dist / "cgi-bin" / ("catalog" + EXT)
    server = OUTPUT / ("cathode" + EXT)
    if OUTPUT.exists():
        shutil.rmtree(OUTPUT)
    shutil.copytree("web", dist)
    catalog.parent.mkdir()
    shutil.copy("LICENSE", OUTPUT)
    shutil.copy("packaging/START.txt", OUTPUT)
    run("npm.cmd" if WINDOWS else "npm", "ci", "--ignore-scripts", "--no-audit")
    hls = Path("node_modules/hls.js")
    dash = Path("node_modules/dashjs")
    shutil.copy(hls / "dist/hls.min.js", dist)
    shutil.copy(hls / "LICENSE", dist / "hls-LICENSE.txt")
    shutil.copy(dash / "LICENSE.md", dist / "dash-LICENSE.txt")
    for filename in ("dash.all.min.js", "dash.all.min.js.LICENSE.txt"):
        shutil.copy(dash / "dist/modern/umd" / filename, dist)
    # Windows can briefly retain a lock on the compiler after a successful build.
    with TemporaryDirectory(ignore_cleanup_errors=WINDOWS) as temp:
        blood = compiler(Path(temp))
        run(blood, "--version")
        run(blood, "build", "--target", TARGET, "-o", catalog)
    goarch = "amd64" if ARCH == "x64" else "arm64"
    run("go", "build", "-trimpath", "-ldflags=-s -w", "-o", server, "packaging/server.go",
        env={**os.environ, "GOARCH": goarch, "CGO_ENABLED": "0"})
    smoke_test(server.resolve(), catalog.resolve())
    shutil.make_archive(str(OUTPUT), "zip" if WINDOWS else "gztar", OUTPUT.parent, OUTPUT.name)


if __name__ == "__main__":
    build()
