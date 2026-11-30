"""Build the self-hosted Noto Serif TC subset from the site's own text.

Usage:
  python scripts/subset-font.py              # rebuild src/assets/fonts/ (needs fonttools + brotli)
  python scripts/subset-font.py --src FILE   # use an already-downloaded NotoSerifTC[wght].ttf

Characters come from `node scripts/font-chars.mjs` (the single owner of that list);
`npm run check:font` fails when site text outgrows the last build.
Self-hosted rather than Google Fonts: German courts have ruled remote Google Fonts
loading a GDPR breach, and the site CSP blocks third-party font hosts.
"""
import argparse
import hashlib
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent.parent
# Under src/ so Vite fingerprints the file and applies the GitHub Pages base path.
OUT_DIR = ROOT / "src" / "assets" / "fonts"
OUT_FONT = OUT_DIR / "noto-serif-tc-subset.woff2"
OUT_CHARS = OUT_DIR / "noto-serif-tc-subset.chars.txt"

# Pinned to a google/fonts commit so rebuilds are reproducible; OFL-1.1 licensed.
SRC_COMMIT = "6d17dab13b85129360f9748f057c7f67c5f484d4"
SRC_URL = (
    "https://raw.githubusercontent.com/google/fonts/"
    + SRC_COMMIT
    + "/ofl/notoseriftc/NotoSerifTC%5Bwght%5D.ttf"
)
SRC_SHA256 = "0077e18f57c6908f4a000969880940bdb0dad057c0e8d98b49dc364c3d1b09c6"

# The site uses font-normal/medium/semibold only (400-600); trimming the axis
# keeps one variable file instead of three static ones.
WEIGHT_RANGE = (400, 600)


def fetch_source(path_arg):
    if path_arg:
        src = Path(path_arg)
    else:
        src = Path(tempfile.gettempdir()) / ("NotoSerifTC-" + SRC_COMMIT[:7] + ".ttf")
        if not src.exists():
            print("downloading " + SRC_URL)
            urllib.request.urlretrieve(SRC_URL, src)
    digest = hashlib.sha256(src.read_bytes()).hexdigest()
    if digest != SRC_SHA256:
        sys.exit("source font hash mismatch: " + digest)
    return src


def site_chars():
    result = subprocess.run(
        ["node", str(ROOT / "scripts" / "font-chars.mjs")],
        capture_output=True, check=True, encoding="utf-8",
    )
    return result.stdout


def main():
    parser = argparse.ArgumentParser(description="Build the self-hosted Noto Serif TC subset.")
    parser.add_argument("--src", help="local NotoSerifTC[wght].ttf")
    args = parser.parse_args()

    chars = site_chars()
    font = TTFont(fetch_source(args.src))
    options = subset.Options()
    options.layout_features = ["*"]
    options.notdef_outline = True
    subsetter = subset.Subsetter(options)
    subsetter.populate(text=chars)
    subsetter.subset(font)
    # Instancing after subsetting: the full font raises KeyError in the instancer,
    # and the smaller font instances in seconds instead of minutes.
    font = instancer.instantiateVariableFont(font, {"wght": WEIGHT_RANGE})

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    font.flavor = "woff2"
    font.save(OUT_FONT)
    OUT_CHARS.write_text(chars, encoding="utf-8")
    size_kb = OUT_FONT.stat().st_size // 1024
    print("wrote " + str(OUT_FONT.relative_to(ROOT)) + " (" + str(size_kb) + " KB, "
          + str(len(chars)) + " chars)")


if __name__ == "__main__":
    main()
