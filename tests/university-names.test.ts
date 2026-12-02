import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import universities from '../src/data/universities.json';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const selfZh = JSON.parse(read('scripts/data-build/universities_zh.json')) as Record<string, string>;

// Characters that exist only in Simplified Chinese; none may appear in a name the page shows.
const SIMPLIFIED = /[国学术语应实经对时务员业东车长门间书读写选进远运认识该让请调历记载显图库级区县场营规发电爱馆师医农赖腾尔纽伦维韦兰凯顿罗莱费贝萨诺乌锡艺乐济计阳]/;
const trad = JSON.parse(read('scripts/data-build/universities_zh_trad.json')) as Record<string, string>;

describe('university Chinese names', () => {
  it('no name contains Simplified-only characters', () => {
    for (const u of universities) expect(u.name_zh, u.id).not.toMatch(SIMPLIFIED);
  });

  it('the Traditional map is what the data holds and the build applies it', () => {
    for (const [id, zh] of Object.entries(trad)) expect(universities.find((x) => x.id === id)?.name_zh, id).toBe(zh);
    expect(read('scripts/data-build/build_universities.py')).toContain('TRAD_ZH.get(sid)');
  });

  it('every school has a Chinese name with a known source', () => {
    for (const u of universities) {
      expect(u.name_zh, u.id).toBeTruthy();
      expect(['wikidata', 'self'], u.id).toContain(u.name_zh_src);
    }
  });

  it('self-translated names match the file the build script merges, so a rebuild keeps them', () => {
    for (const u of universities.filter((x) => x.name_zh_src === 'self')) expect(selfZh[u.id], u.id).toBe(u.name_zh);
    expect(read('scripts/data-build/build_universities.py')).toContain('SELF_ZH.get(sid)');
  });

  it('the page labels self-translated names as unofficial', () => {
    expect(read('src/pages/Universities.tsx')).toMatch(/name_zh_src === 'self'[\s\S]{0,200}自譯/);
    expect(read('src/lib/universityTags.ts')).toContain('name_zh_src');
  });
});
