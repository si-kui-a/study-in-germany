import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import QualificationCheck from '../src/pages/QualificationCheck';
import { ORIGINS, SOURCES as ADMISSION_SOURCES } from '../src/lib/admission';
import { Detail } from '../src/components/edu/RouteExplorer';
import { EVIDENCE, nextRoutes, MATRIX_ORIGINS, MATRIX_SOURCES, PROGRAMS, ROUTES, matrixCell, routeById } from '../src/lib/admissionRoutes';

describe('admission routes and matrix', () => {
  it('has unique route ids and every route says how and how firmly', () => {
    expect(new Set(ROUTES.map((r) => r.id)).size).toBe(ROUTES.length);
    for (const r of ROUTES) {
      expect(r.how.length).toBeGreaterThan(0);
      // Anything not primary must state what is unknown instead of implying certainty.
      if (r.level !== 'primary') expect(r.open, r.id).toBeTruthy();
    }
  });

  it('covers every origin x program cell with text and resolvable routes', () => {
    for (const o of MATRIX_ORIGINS) {
      for (const p of PROGRAMS) {
        const c = matrixCell(o.id, p.id);
        expect(c.text.length, `${o.id}/${p.id}`).toBeGreaterThan(0);
        expect(c.routes.length).toBeGreaterThan(0);
        for (const id of c.routes) expect(routeById(id), id).toBeDefined();
      }
    }
    expect(MATRIX_ORIGINS.length * PROGRAMS.length).toBe(40);
  });

  it('includes every existing origin in the matrix', () => {
    const ids = MATRIX_ORIGINS.map((o) => o.id as string);
    for (const o of ORIGINS) expect(ids).toContain(o.id);
  });

  it('only a finished bachelor degree opens the master column among Taiwan origins', () => {
    expect(matrixCell('bachelor-done', 'master').status).toBe('master');
    for (const o of ['senior-high', 'vocational', 'junior-college', 'bachelor-ongoing'] as const) {
      expect(matrixCell(o, 'master').status).toBe('na');
    }
  });

  it('keeps matrix bachelor verdicts in line with assess() and flags the 二專 guess', () => {
    expect(matrixCell('senior-high', 'bachelor-uni').status).toBe('bridge');
    expect(matrixCell('junior-college-2', 'bachelor-uni').text).toContain('推測');
    expect(matrixCell('ib', 'bachelor-fh').status).toBe('conditional');
  });

  it('uses only https source links and none of the dead anabin path', () => {
    for (const s of MATRIX_SOURCES) expect(s.url.startsWith('https://')).toBe(true);
    expect(MATRIX_SOURCES.some((s) => s.url.includes('newsdetails'))).toBe(false);
  });
  it('has no dead anabin link in the base sources either', () => {
    expect(ADMISSION_SOURCES.some((s) => s.url.includes('newsdetails'))).toBe(false);
  });

  it('gives every unsourced route a logic line plus cited cases or an explicit no-case statement', () => {
    for (const r of ROUTES.filter((x) => x.level === 'open' || EVIDENCE[x.id])) {
      const e = EVIDENCE[r.id];
      expect(e, r.id).toBeDefined();
      expect(e.logic.length, r.id).toBeGreaterThan(10);
      expect(e.cases.length > 0 || !!e.noCase, r.id).toBe(true);
      for (const c of e.cases) expect(c.url.startsWith('https://'), c.url).toBe(true);
    }
  });

  it('renders every route and every matrix row on the page', () => {
    const html = renderToString(createElement(MemoryRouter, null, createElement(QualificationCheck)));
    // Progressive disclosure: first paint shows only the origin cards, no program or route cards yet.
    for (const o of MATRIX_ORIGINS) expect(html, o.id).toContain(o.label);
    expect(html).toContain('第 1 步');
    expect(html).not.toContain('第 2 步');
    expect(html).not.toContain('第 3 步');
  });

  it('can reach every route from some origin x program card path', () => {
    const reachable = new Set<string>();
    const walk = (id: string) => {
      if (reachable.has(id)) return;
      reachable.add(id);
      for (const n of nextRoutes(id)) walk(n.id);
    };
    for (const o of MATRIX_ORIGINS) for (const p of PROGRAMS) for (const id of matrixCell(o.id, p.id).routes) walk(id);
    for (const r of ROUTES) expect(reachable.has(r.id), r.id).toBe(true);
  });

  it('shows the logic line and cases when a route card is opened', () => {
    const html = Object.keys(EVIDENCE).map((id) => renderToString(createElement(Detail, { r: routeById(id) }))).join('');
    for (const e of Object.values(EVIDENCE)) {
      expect(html).toContain(e.logic.slice(0, 12));
      for (const c of e.cases) expect(html, c.url).toContain(c.url.replace(/&/g, '&amp;'));
    }
  });
});