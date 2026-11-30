#!/usr/bin/env node
// Owns the list of characters the self-hosted serif subset must cover.
// Usage:
//   node scripts/font-chars.mjs          # print the characters (subset-font.py reads this)
//   node scripts/font-chars.mjs --check  # exit 1 if site text uses characters the subset was not built for
// Why: the font is subset to the site's own text to keep it small; any new
// text added later must trigger a rebuild, or those glyphs silently fall back.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(import.meta.url), '..', '..');
const MANIFEST = join(ROOT, 'src', 'assets', 'fonts', 'noto-serif-tc-subset.chars.txt');
const TEXT_EXT = new Set(['.ts', '.tsx', '.json', '.css', '.html']);

// Always included so typed-in content (names, prices, German words) renders in
// the same face even when it is not in the source files yet.
const BASE_RANGES = [
  [0x20, 0x7e], // ASCII
  [0xa0, 0xff], // Latin-1: German umlauts, ß, €-adjacent symbols
  [0x2010, 0x2027], // dashes, quotes, ellipsis
  [0x20ac, 0x20ac], // €
  [0x3000, 0x303f], // CJK punctuation
  [0xff01, 0xff5e], // full-width forms
];

function walk(dir, out) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (TEXT_EXT.has(extname(name))) out.push(path);
  }
  return out;
}

export function siteChars() {
  const set = new Set();
  for (const [lo, hi] of BASE_RANGES) for (let c = lo; c <= hi; c++) set.add(c);
  const files = walk(join(ROOT, 'src'), [join(ROOT, 'index.html')]);
  for (const file of files) {
    for (const ch of readFileSync(file, 'utf8')) {
      const cp = ch.codePointAt(0);
      // Only scripts the font can draw; emoji and controls are left to the system.
      if (cp >= 0x20 && cp < 0x1f000 && cp !== 0xfeff) set.add(cp);
    }
  }
  return [...set].sort((a, b) => a - b);
}

const chars = siteChars();
if (process.argv.includes('--check')) {
  if (!existsSync(MANIFEST)) {
    console.error(`missing ${MANIFEST}; run: python scripts/subset-font.py`);
    process.exit(1);
  }
  const built = new Set([...readFileSync(MANIFEST, 'utf8')].map((c) => c.codePointAt(0)));
  const missing = chars.filter((c) => !built.has(c));
  if (missing.length) {
    const sample = String.fromCodePoint(...missing.slice(0, 40));
    console.error(`font subset is missing ${missing.length} character(s): ${sample}`);
    console.error('run: python scripts/subset-font.py');
    process.exit(1);
  }
  console.log(`ok font subset covers all ${chars.length} site characters`);
} else {
  process.stdout.write(String.fromCodePoint(...chars));
}
