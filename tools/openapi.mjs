// The API specifications behind the integration guides.
//
//   syncSpecs   fetch the live openapi.json of every book (book.json "openapi.url") into <book>/openapi.json;
//               report a new API version and the changelog entries newer than "openapi.reviewed"
//               (the spec version the guide text was last checked against). Offline: the saved copy is used.
//   checkBooks  check the guide text against the specs: every "##METHOD /path##" must exist, and the
//               permission column of the endpoint tables must match the operation's x-permissions.
//
// CLI: npm run openapi [-- <book…>] [--offline]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { LANGS } from './config.mjs';
import { loadBooks, pickBooks, specFile, readSpec } from './books.mjs';

const METHODS = ['get', 'post', 'put', 'patch', 'delete'];

// "1.1.10" > "1.1.2"
const cmpVer = (a, b) => {
  const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  return 0;
};

export async function syncSpecs(books, { offline = false } = {}) {
  const out = [];
  for (const book of books.filter(b => b.openapi)) {
    const file = specFile(book);
    const saved = readSpec(book);
    let spec = saved, source = 'saved', error;
    if (!offline) {
      try {
        const res = await fetch(book.openapi.url, { signal: AbortSignal.timeout(20000), headers: { accept: 'application/json' } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = await res.text();
        spec = JSON.parse(text);
        source = 'live';
        // kept byte for byte as the API serves it: this is the file delivered with the guide
        const before = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
        if (before !== text) fs.writeFileSync(file, text, 'utf8');
      } catch (e) { error = e.message; }
    }
    if (!spec) throw new Error(`${book.id}: no openapi.json (${error ?? 'offline'}) – run once online`);
    const version = spec.info?.version;
    const newer = (spec.info?.['x-changelog'] ?? []).filter(c => cmpVer(c.version, book.openapi.reviewed) > 0);
    const r = { book: book.id, version, reviewed: book.openapi.reviewed, source, error, previous: saved?.info?.version, newer, spec };
    out.push(r);
    const what = source === 'live' ? `live ${book.openapi.url}` : `saved copy${error ? ` (live fetch failed: ${error})` : ''}`;
    console.log(`  ${book.id}: API ${version} from ${what}${r.previous && r.previous !== version ? ` – was ${r.previous}` : ''}`);
    if (newer.length) {
      console.warn(`  ! ${book.id}: the guide was reviewed against ${book.openapi.reviewed}; newer changes to check:`);
      for (const c of newer) console.warn(`      ${c.version} (${c.date}): ${c.changes}`);
    }
  }
  return out;
}

// "/vehicles/{id}/timeline?x=1" -> "/vehicles/{}/timeline"
const norm = p => p.replace(/[?#].*$/, '').replace(/\{[^}]*\}/g, '{}').replace(/\/+$/, '') || '/';

function operations(spec, prefix) {
  const ops = new Map();
  for (const [p, item] of Object.entries(spec.paths ?? {}))
    for (const m of METHODS) if (item[m]) {
      const perms = item[m]['x-permissions'] ?? [];
      ops.set(`${m.toUpperCase()} ${norm(p)}`, { path: p, perms: Array.isArray(perms) ? perms : [perms] });
      // the guides may leave the version prefix out: "GET /vehicles" = "GET /api/1.1/vehicles"
      if (prefix && p.startsWith(prefix + '/')) ops.set(`${m.toUpperCase()} ${norm(p.slice(prefix.length))}`, { path: p, perms: Array.isArray(perms) ? perms : [perms] });
    }
  return ops;
}

export function checkBooks(books, specs) {
  const all = loadBooks();
  const byId = Object.fromEntries(all.map(b => [b.id, b]));
  const specOf = id => specs.find(s => s.book === id)?.spec ?? readSpec(byId[id]);
  const problems = [];
  for (const book of books.filter(b => b.openapi)) {
    const targets = (book.openapi.checkAgainst ?? [book.id]).map(id => ({ id, ops: operations(specOf(id), byId[id].openapi.prefix) }));
    const find = key => targets.map(t => t.ops.get(key)).find(Boolean);
    for (const lang of Object.keys(LANGS)) {
      for (const ch of book.chapters) {
        const f = path.join(book.dir, 'xwiki', lang, `${ch}.xwiki`);
        if (!fs.existsSync(f)) { problems.push(`${book.id}/${lang}: missing chapter ${ch}.xwiki`); continue; }
        const lines = fs.readFileSync(f, 'utf8').split(/\r?\n/);
        lines.forEach((line, i) => {
          const where = `${path.relative(book.dir, f)}:${i + 1}`;
          for (const m of line.matchAll(/##(GET|POST|PUT|PATCH|DELETE) (\/[^#\s]*)##/g)) {
            const key = `${m[1]} ${norm(m[2])}`;
            const op = find(key);
            if (!op) { problems.push(`${book.id} ${where}: ${m[1]} ${m[2]} is not in the specification`); continue; }
            // endpoint table row: |##METHOD /path##|##perm##, ##perm##|…
            const row = line.match(/^\|##[A-Z]+ [^#]+##\|([^|]*)\|/);
            if (row && line.indexOf(m[0]) === 1) {
              const doc = [...row[1].matchAll(/##([a-z_]+:[a-z]+)##/g)].map(x => x[1]).sort();
              const spec = [...op.perms].sort();
              if (doc.join() !== spec.join()) problems.push(`${book.id} ${where}: ${m[1]} ${m[2]} permission ${doc.join(', ') || '–'} ≠ spec ${spec.join(', ') || '–'}`);
            }
          }
        });
      }
    }
  }
  for (const p of problems) console.warn(`  ! ${p}`);
  if (!problems.length) console.log(`  ✓ guide text matches the specifications (${books.filter(b => b.openapi).map(b => b.id).join(', ')})`);
  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const books = pickBooks(loadBooks(), args.filter(a => !a.startsWith('--'))).filter(b => b.openapi);
  const specs = await syncSpecs(books, { offline: args.includes('--offline') });
  const problems = checkBooks(books, specs);
  process.exitCode = problems.length ? 1 : 0;
}
