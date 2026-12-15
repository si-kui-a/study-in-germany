import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

// Runs the Python build rules themselves, so undoing a rule fails here even though
// the checked-in JSON (built earlier) would still pass the data tests.
const py = process.platform === 'win32' ? 'python' : 'python3';
function runPy(code: string) {
  const r = spawnSync(py, ['-I', '-c', `import sys; sys.path.insert(0, 'scripts/data-build')\n${code}`], { encoding: 'utf-8' });
  return { ok: r.status === 0, err: r.stderr };
}

describe('university build rules (issue #157)', () => {
  it('the crawler rejects event pages, which expire and go 404', () => {
    const r = runPy([
      'import build_university_fields as f',
      "bad = ['https://a.de/termine/x', 'https://a.de/veranstaltungen/2026/x', 'https://a.de/veranstaltung/x', 'https://a.de/studieninformationstag/x', 'https://a.de/de/schnuppervorlesung-x', 'https://a.de/de/Online-Info-Session_BM', 'https://a.de/de/sif-2026']",
      'assert all(f.BAD_TARGET.search(u) for u in bad), [u for u in bad if not f.BAD_TARGET.search(u)]',
      "assert not f.BAD_TARGET.search('https://a.de/studium/informatik')",
    ].join('\n'));
    expect(r.err).toBe('');
    expect(r.ok).toBe(true);
  });

  it('every build drops expired event pages and confirmed dead links from the cache (issue #162)', () => {
    const r = runPy([
      'import build_universities as b',
      "gone = sorted(b.DEAD_LINKS)[0]",
      "ev = 'https://a.de/de/sif-2026'",
      "ok = 'https://a.de/studium/informatik'",
      "b.FIELDS['t'] = {'areas': {'cs': ev, 'biz': gone, 'eng': ok}, 'subjects': {'inf': ev, 'mech': ok}}",
      "row = {'id': 't', 'website': 'https://a.de/'}",
      'b.apply_local(row)',
      "assert row['fields_src'] == {'cs': 'https://a.de/', 'biz': 'https://a.de/', 'eng': ok}, row['fields_src']",
      "assert row['subjects'] == {'mech': ok}, row['subjects']",
    ].join('\n'));
    expect(r.err).toBe('');
    expect(r.ok).toBe(true);
  });

  it('every build applies the hand-checked website fixes over Wikidata', () => {
    const r = runPy([
      'import build_universities as b',
      'for sid, fix in b.SITE_FIX.items():',
      "    row = {'id': sid, 'website': 'http://dead.example/'}",
      '    b.apply_local(row)',
      "    assert row['website'] == fix['website'], sid",
    ].join('\n'));
    expect(r.err).toBe('');
    expect(r.ok).toBe(true);
  });
});
