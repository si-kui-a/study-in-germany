import schools from '../data/schools.json';

// Single owner of chain (multi-branch brand) grouping. Branch pages stay reachable and keep their
// ids (reviews and ratings key on them), but search engines are pointed at /chains/<slug>/ via
// canonical and the sitemap lists only the chain page: branch pages differ only by city name.
export interface ChainDef {
  slug: string;
  prefix: string; // school id prefix shared by every branch
  zh: string;
}

const DEFS: ChainDef[] = [
  { slug: 'sprachschule-aktiv', prefix: 'sprachschule-aktiv-', zh: 'Sprachschule Aktiv' },
  { slug: 'deutschakademie', prefix: 'deutschakademie-', zh: 'DeutschAkademie' },
  { slug: 'alpadia', prefix: 'alpadia-', zh: 'Alpadia' },
  { slug: 'berlitz', prefix: 'berlitz-', zh: 'Berlitz' },
  { slug: 'bws-germanlingua', prefix: 'bws-germanlingua-', zh: 'BWS Germanlingua' },
  { slug: 'goethe', prefix: 'goethe-', zh: '歌德學院 Goethe-Institut' },
  { slug: 'inlingua', prefix: 'inlingua-', zh: 'inlingua' },
  { slug: 'humboldt-institut', prefix: 'humboldt-institut-', zh: '洪堡學院 Humboldt-Institut' },
  { slug: 'did', prefix: 'did-', zh: 'did 德語學院 did deutsch-institut' },
];

export interface ChainGroup extends ChainDef {
  branches: typeof schools;
}

export const CHAIN_GROUPS: ChainGroup[] = DEFS.map((d) => ({
  ...d,
  branches: schools.filter((s) => s.id.startsWith(d.prefix)),
})).filter((g) => g.branches.length >= 2);

export const chainGroup = (slug: string | undefined) => CHAIN_GROUPS.find((g) => g.slug === slug);
export const chainOfSchool = (id: string) => CHAIN_GROUPS.find((g) => id.startsWith(g.prefix));
