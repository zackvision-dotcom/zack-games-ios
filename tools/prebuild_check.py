"""Pre-build gate (Expert 30/11, Barre Z): every game queued in ios/build-queue.txt or android/build-queue.txt must pass
games-kit/quality/check_glyphs.py (0 blank character with the kit fonts). Run by .git/hooks/pre-push; exit 1 blocks the push.
Usage: python tools/prebuild_check.py"""
import json, os, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHECK = os.path.join(os.path.expanduser("~"), "Documents", "games-kit", "quality", "check_glyphs.py")
PY = os.path.join(os.path.expanduser("~"), "claude-work", ".venv", "Scripts", "python.exe")

def queued(path):
    out = []
    for line in open(os.path.join(ROOT, path), encoding="utf-8"):
        line = line.strip()
        if line and not line.startswith("#"):
            out.append(line.split()[0])
    return out

webs = set(queued("ios/build-queue.txt"))
flav = {g["flavor"]: g["web"] for g in json.load(open(os.path.join(ROOT, "android", "games.json"), encoding="utf-8"))}
for f in queued("android/build-queue.txt"):
    if f not in flav:
        sys.exit(f"prebuild_check: flavor inconnu {f}")
    webs.add(flav[f])
pages = [os.path.join(ROOT, "ios", w, "Web", "index.html") for w in sorted(webs)]
pages = [p for p in pages if os.path.exists(p)]
if not pages:
    print("prebuild_check: rien en file"); sys.exit(0)
r = subprocess.run([PY if os.path.exists(PY) else sys.executable, "-X", "utf8", CHECK] + pages)
if r.returncode:
    print("prebuild_check: caractère(s) vide(s) -> build bloqué (corriger la police ou le texte, puis repousser)")
sys.exit(r.returncode)
