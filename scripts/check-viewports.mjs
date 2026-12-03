// Runs the shared device-size check (_scripts/check_viewports.py) over every kind of prerendered
// page: all static routes plus one sample of each dynamic route. Needs `npm run build` first.
// The checker lives in the cross-project scripts repo (single owner of the rules and device list),
// so on a machine without it (CI) this prints a notice and exits 0 instead of failing the build.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { BASE_PATH } from '../site.config.mjs';

const CHECKER = process.env.CHECK_VIEWPORTS_PY ?? 'C:/Projects/_scripts/check_viewports.py';
const PYTHON = process.env.PYTHON ?? 'python';
// V1 is always blocking in the checker; V2 and V3 are at zero so they block too. V4 (long short-strings
// wrapping at 320px) stays report-only until it reaches zero (see docs/視覺規範.md).
const BLOCK = 'V2,V3';

if (!existsSync(CHECKER)) {
  console.log(`check-viewports: 找不到 ${CHECKER}，略過（本機才跑）。`);
  process.exit(0);
}
if (!existsSync('dist/index.html')) {
  console.error('check-viewports: 沒有 dist/，先跑 npm run build。');
  process.exit(1);
}

// Every directory holding an index.html is a page; keep the first of each section (/schools/*, /faq/* ...).
function routes() {
  const out = new Map();
  const walk = (dir, route) => {
    if (existsSync(join(dir, 'index.html'))) {
      const section = route.split('/')[1] ?? '';
      const depth = route.split('/').length;
      const key = depth > 2 ? section : route;
      if (!out.has(key)) out.set(key, route);
    }
    for (const name of readdirSync(dir).sort()) {
      const p = join(dir, name);
      if (name !== 'assets' && statSync(p).isDirectory()) walk(p, `${route}/${name}`);
    }
  };
  walk('dist', '');
  return [...out.values()].map((r) => (r === '' ? '/' : `${r}/`));
}

// A free port of our own: a fixed one may already serve some other build, and we would test that instead.
const PORT = await new Promise((resolve) => {
  const probe = createServer().listen(0, () => {
    const { port } = probe.address();
    probe.close(() => resolve(port));
  });
});
const pages = routes();
const base = BASE_PATH.replace(/\/$/, '');
// --bypass-lock: a vite preview already open for this project (a hand-served preview) would otherwise
// make this check fail with "沒起來"
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort', '--bypass-lock'], {
  stdio: 'ignore',
});
const stop = () => server.kill();
process.on('exit', stop);

let exited = false;
server.on('exit', () => {
  exited = true;
});
let up = false;
for (let i = 0; i < 50 && !exited; i++) {
  try {
    if ((await fetch(`http://localhost:${PORT}${base}/`)).ok) {
      up = true;
      break;
    }
  } catch {
    /* not up yet */
  }
  await new Promise((r) => setTimeout(r, 200));
}

if (!up) {
  console.error('check-viewports: vite preview 沒起來。');
  process.exit(1);
}
const urls = pages.map((p) => `http://localhost:${PORT}${base}${p === '/' ? '/' : p}`);
console.log(`check-viewports: ${urls.length} 頁 × 9 種裝置寬`);
const res = spawnSync(PYTHON, ['-I', '-X', 'utf8', CHECKER, ...urls, '--strict', '--block', BLOCK, '--top', '5', ...process.argv.slice(2)], { stdio: 'inherit' });
stop();
process.exit(res.status ?? 1);
