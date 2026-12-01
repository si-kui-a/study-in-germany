import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, extractValue, pageText, robotsAllows } from '../scripts/monitor-sources.mjs';

const config = JSON.parse(readFileSync(new URL('../config/source-monitoring.json', import.meta.url), 'utf8'));
const faq = JSON.parse(readFileSync(new URL('../src/data/faq.json', import.meta.url), 'utf8'));

describe('extractValue', () => {
  it('rejoins digits a site split across tags (minijob-zentrale renders "6<span>03</span>")', () => {
    const text = pageText('<p>nicht mehr als 6<span>03</span> Euro verdienen</p>');
    expect(extractValue(text, 'nicht mehr als ([\\d\\s.,]+) Euro verdienen')).toBe('603');
  });
  it('returns null when the watched wording is gone, so a redesign is reported, not read as a value', () => {
    expect(extractValue('page redesigned', 'von ([\\d,]+) €')).toBeNull();
  });
});

describe('robotsAllows', () => {
  const robots = 'User-agent: Googlebot\nDisallow: /\n\nUser-agent: *\nDisallow: /intern/ # staff\n';
  it('applies only the * group', () => {
    expect(robotsAllows(robots, '/DE/page')).toBe(true);
    expect(robotsAllows(robots, '/intern/x')).toBe(false);
  });
});

describe('evaluate', () => {
  const sources = [{ id: 'a', expected: '603' }];
  it('reports a changed value immediately', () => {
    const r = evaluate(sources, { a: { value: '650', context: '' } }, {}, 3);
    expect(r.changed.map((c) => c.value)).toEqual(['650']);
  });
  it('opens nothing for a flaky fetch until the configured streak, and a success resets it', () => {
    let state = {};
    for (const expected of [0, 0, 1]) {
      const r = evaluate(sources, { a: { error: 'HTTP 503' } }, state, 3);
      expect(r.failing.length).toBe(expected);
      state = r.state;
    }
    expect(evaluate(sources, { a: { value: '603' } }, state, 3).state).toEqual({});
  });
});

describe('monitored sources', () => {
  it('point at FAQ items that exist and cite the same URL', () => {
    for (const source of config.sources) {
      for (const ref of source.used_in) {
        const item = faq.find((f) => `faq:${f.id}` === ref);
        expect(item, ref).toBeDefined();
        expect(item.sources.map((s) => s.url), ref).toContain(source.url);
      }
    }
  });
});

describe('check-monitoring-scope', () => {
  const run = (cfg) => {
    const dir = mkdtempSync(join(tmpdir(), 'scope-'));
    const file = join(dir, 'c.json');
    writeFileSync(file, JSON.stringify(cfg));
    return spawnSync(process.execPath, ['scripts/check-monitoring-scope.mjs'], {
      env: { ...process.env, SOURCE_MONITORING_CONFIG: file }, encoding: 'utf8',
    });
  };
  it('accepts the committed config', () => expect(run(config).status).toBe(0));
  it('rejects a source on an unregistered domain or without a single capture group', () => {
    const bad = structuredClone(config);
    bad.sources[0].url = 'https://example.com/blog';
    bad.sources[1].pattern = 'no group';
    const r = run(bad);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('未登錄於 authorities');
    expect(r.stderr).toContain('剛好一個擷取群組');
  });
});

describe('workflows', () => {
  // 2026-12-01: content-health piped checks into `| tee` under the default `bash -e` (no pipefail),
  // so failing checks still counted as success and the maintenance issue was never opened.
  it('steps that pipe a command set `shell: bash` so pipefail keeps the exit code', () => {
    const dir = new URL('../.github/workflows/', import.meta.url);
    for (const name of readdirSync(dir)) {
      const steps = readFileSync(new URL(name, dir), 'utf8').split(/\n\s*- (?=name:|uses:|run:)/);
      for (const step of steps) {
        // Pipes inside $(...) only capture a value the script checks itself; pipefail there turns SIGPIPE into failures.
        const piped = /run:/.test(step) && step.split(/\r?\n/)
          .some((ln) => !ln.includes('$(') && /[^|]\|\s*(tee|tail|head|grep)\b/.test(ln));
        if (piped) expect(step, `${name}: ${step.slice(0, 80)}`).toMatch(/shell:\s*bash/);
      }
    }
  });
});
