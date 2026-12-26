#!/usr/bin/env python3
"""Fetch the shared-library set for the ZCode cloud runtime (Alibaba Cloud
Linux 8 family, glibc 2.28) from the AlmaLinux 8 mirrors and extract it.

Why: the ZCode cloud runs AL8/RHEL-8 (kernel `*.kangaroo.al8.x86_64`,
glibc 2.28). Debian 12 libs bundled by the previous script require
GLIBC_2.38/2.39 symbols and the browser loader dies instantly there.
The cloud image itself lacks glib/nss/X-client libs entirely (probe:
system-only run failed on missing libglib-2.0), so bundling is mandatory.

Output: <dest>/chromium_libs/*.so*  (ELF shared objects, AL8-compatible)
"""
import re
import shutil
import sys
import tempfile
import urllib.request
from pathlib import Path

try:
    import rpmfile
except ImportError:
    sys.exit("pip install rpmfile first")

REPOS = [
    "https://repo.almalinux.org/almalinux/8/BaseOS/x86_64/os/Packages/",
    "https://repo.almalinux.org/almalinux/8/AppStream/x86_64/os/Packages/",
]

# package name (AlmaLinux 8) -> list of lib filename prefixes we need from it.
# We ship every *.so* the rpm carries under usr/lib64 (packages are internally
# consistent), but keep the map for reporting.
PACKAGES = [
    "glib2",
    "nspr",
    "nss",
    "nss-util",
    "nss-softokn",
    "dbus-libs",
    "atk",
    "at-spi2-atk",
    "at-spi2-core",
    "alsa-lib",
    "libdrm",
    "mesa-libgbm",
    "libxkbcommon",
    "libselinux",
    "libblkid",
    "libmount",
    "libuuid",
    "libcap",
    "systemd-libs",
    "expat",
    "libffi",
    "xz-libs",
    "zstd",
    "libgcrypt",
    "libgpg-error",
    "libxml2",
    "libX11",
    "libXau",
    "libxcb",
    "libXext",
    "libXfixes",
    "libXrender",
    "libXrandr",
    "libXi",
    "libXcomposite",
    "libXdamage",
    "libXdmcp",
    "zlib",
    "pcre2",
    "pcre",
    "lz4-libs",
    "sqlite-libs",
    "gnutls",
    "nettle",
    "gmp",
    "p11-kit",
    "libidn2",
    "libunistring",
    "libtasn1",
    "libwayland-server",
    "libatomic",
    "libwayland-client",
]

def fetch_listing(url: str) -> str:
    with urllib.request.urlopen(url, timeout=60) as r:
        return r.read().decode("utf-8", "replace")

def find_rpm(listings: list[tuple[str, str]], pkg: str) -> tuple[str, str] | None:
    """Return (url, filename) of the newest rpm for pkg across listings."""
    best: tuple[tuple[object, ...], str] | None = None
    for url, listing in listings:
        for m in re.finditer(rf'href="({re.escape(pkg)}-(\d[\w.~+]*?)-(\d+)\.el8[\w.]*\.x86_64\.rpm)"', listing):
            fname, ver, rel = m.group(1), m.group(2), m.group(3)
            nums = tuple(int(x) if x.isdigit() else 0 for x in re.findall(r"\d+", ver))
            key = (len(nums), nums, int(rel), fname)
            if best is None or key > best[0]:
                best = (key, url + fname)
    return (best[1], best[0][3]) if best else None

def main(dest: Path) -> None:
    listings = [(u, fetch_listing(u)) for u in REPOS]
    libs_dir = dest / "chromium_libs"
    libs_dir.mkdir(parents=True, exist_ok=True)
    missing: list[str] = []
    report: list[str] = []

    for pkg in PACKAGES:
        hit = find_rpm(listings, pkg)
        if not hit:
            missing.append(pkg)
            continue
        url, fname = hit
        with tempfile.TemporaryDirectory() as td:
            rpm_path = Path(td) / fname
            urllib.request.urlretrieve(url, rpm_path)
            with rpmfile.RPMFile(rpm_path) as rpm:
                copied = 0
                links: list[tuple[str, str]] = []
                for member in rpm.getmembers():
                    norm = member.name.lstrip("./")
                    if "/lib64/" not in norm:
                        continue
                    base = Path(norm).name
                    if ".so" not in base:
                        continue
                    if getattr(member, "issymlink", 0):
                        # rpmfile models cpio symlinks as a tiny "file" whose
                        # data is the target path (no linkname attribute).
                        # Materialize as a copy: the loader needs literal
                        # SONAME filenames and the packager bans symlinks.
                        try:
                            target = rpm.extractfile(member).read().decode().strip()
                            links.append((base, Path(target).name))
                        except Exception as e:  # noqa: BLE001
                            print(f"  warn: {pkg}/{base}: symlink unreadable: {e}", file=sys.stderr)
                        continue
                    if getattr(member, "isdir", 0):
                        continue
                    try:
                        out = libs_dir / base
                        with rpm.extractfile(member) as src, open(out, "wb") as dst:
                            shutil.copyfileobj(src, dst)
                        copied += 1
                    except Exception as e:  # noqa: BLE001
                        print(f"  warn: {pkg}/{base}: {e}", file=sys.stderr)
                for base, target in links:
                    src = libs_dir / target
                    if src.exists():
                        shutil.copyfile(src, libs_dir / base)
                        copied += 1
                    else:
                        print(f"  warn: {pkg}: symlink target missing {base} -> {target}", file=sys.stderr)
                report.append(f"{pkg}: {fname} ({copied} libs)")

    for line in report:
        print(line)
    n = len(list(libs_dir.glob("*.so*")))
    print(f"extracted {n} shared objects into {libs_dir}")
    if missing:
        print("MISSING PACKAGES:", ", ".join(missing), file=sys.stderr)
        sys.exit(1)

if __name__ == "__main__":
    main(Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/pf-browser-bundle/pack"))
