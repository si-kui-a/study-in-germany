import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Site-wide serif (DESIGN_DECISIONS.json cjk-font=B, 2026-11-30): a self-hosted
// subset of the site's own text, never a remote font host.
const root = new URL('../', import.meta.url);
const read = (p: string) => readFileSync(new URL(p, root), 'utf8');

describe('serif font', () => {
  it('subset covers every character the site text uses', () => {
    const run = spawnSync(process.execPath, ['scripts/font-chars.mjs', '--check'], {
      cwd: root,
      encoding: 'utf8',
    });
    expect(run.stderr).toBe('');
    expect(run.status).toBe(0);
  });

  it('sets the serif stack on body and loads no third-party font host', () => {
    const css = read('src/index.css');
    expect(css).toMatch(/body\s*\{[^}]*font-serif/);
    expect(css + read('index.html')).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
  });
});
