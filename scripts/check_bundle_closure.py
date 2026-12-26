#!/usr/bin/env python3
"""STRICT shared-library closure check (v3): readelf DT_NEEDED recursion.

Walks the true dependency graph from the chrome binary through the bundled
libs (no loader, no system fallbacks). Every NEEDED soname must exist inside
the bundle dir or be on the exclusion list (glibc core / libstdc++, which the
cloud image provably provides — node runs there).
"""
import re
import subprocess
import sys
from pathlib import Path

LIBS = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/pf-bundle-check/chromium_libs")
BIN = Path(sys.argv[2] if len(sys.argv) > 2 else "/tmp/pf-bundle-check/chromium_headless_shell-1200/chrome-headless-shell-linux64/chrome-headless-shell")

EXCLUDE = re.compile(
    r"^(libc\.so|libm\.so|libdl\.so|libpthread|librt\.so|libresolv|ld-linux|libgcc_s|libstdc\+\+|libnsl|libthread_db|linux-vdso)"
)

def needed(path: Path) -> list[str]:
    res = subprocess.run(
        ["readelf", "-d", str(path)],
        capture_output=True, text=True, timeout=60,
    )
    out = []
    for line in res.stdout.splitlines():
        m = re.search(r"NEEDED.*\[(.+)\]", line)
        if m:
            out.append(m.group(1))
    return out

def main() -> None:
    if not BIN.exists():
        sys.exit(f"chrome binary missing: {BIN}")
    bundled = {p.name: p for p in LIBS.glob("*.so*")}
    visited: set[str] = set()
    gaps: dict[str, list[str]] = {}
    queue: list[tuple[str, Path]] = [("chrome-headless-shell", BIN)]
    while queue:
        label, path = queue.pop()
        key = str(path)
        if key in visited:
            continue
        visited.add(key)
        for soname in needed(path):
            if EXCLUDE.match(soname):
                continue
            if soname in bundled:
                queue.append((soname, bundled[soname]))
            else:
                gaps.setdefault(soname, []).append(label)
    if gaps:
        print("MISSING SONAMES (true NEEDED graph):")
        for s, users in sorted(gaps.items()):
            uniq = list(dict.fromkeys(users))[:3]
            print(f"  {s}   <- {', '.join(uniq)}")
        sys.exit(1)
    print(f"strict NEEDED-graph closure OK: {len(visited)} files walked, {len(bundled)} bundled, no gaps")

if __name__ == "__main__":
    main()
