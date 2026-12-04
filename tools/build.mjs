// One command for every document: npm run build
//
//   1. fetch the live openapi.json of the API guides (offline: the saved copy)
//   2. check the guide text against the specs (paths, permissions) and report newer API changes
//   3. build the PDFs: user manual + Hub API guide + Positions API guide, EN and RO
//   4. copy each guide's openapi.json next to its PDFs in dist/
//
// Options (all optional):
//   <book…>     manual | hub | positions (default: all)
//   en | ro     one language only
//   --offline   do not fetch the specs, use the saved copies
//   --strict    stop when the check finds a problem or the API has changes newer than the reviewed version
//
// The manual's screenshots are NOT taken here (that needs a signed-in browser): npm run shoot.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, LANGS } from './config.mjs';
import { loadBooks, pickBooks, specFile } from './books.mjs';
import { syncSpecs, checkBooks } from './openapi.mjs';
import { buildPdfs } from './pdf.mjs';

const args = process.argv.slice(2);
const flags = new Set(args.filter(a => a.startsWith('--')));
const langs = args.filter(a => a in LANGS);
const books = pickBooks(loadBooks(), args.filter(a => !a.startsWith('--') && !(a in LANGS)));
const apiBooks = books.filter(b => b.openapi);

if (apiBooks.length) {
  console.log('API specifications');
  const specs = await syncSpecs(apiBooks, { offline: flags.has('--offline') });
  const problems = checkBooks(apiBooks, specs);
  const newer = specs.filter(s => s.newer.length);
  if (flags.has('--strict') && (problems.length || newer.length)) {
    console.error('\n✗ --strict: fix the problems above (or update "openapi.reviewed" in book.json once the guide is checked)');
    process.exit(1);
  }
}

console.log('\nPDF');
const results = await buildPdfs(books, langs.length ? langs : undefined);

// the specification travels with the guide
for (const book of apiBooks) {
  const outDir = path.dirname(path.join(ROOT, book.output));
  fs.mkdirSync(outDir, { recursive: true });
  fs.copyFileSync(specFile(book), path.join(outDir, 'openapi.json'));
  console.log(`  ✓ ${path.relative(ROOT, path.join(outDir, 'openapi.json'))}`);
}

console.log(`\nDone: ${results.length} PDF${results.length === 1 ? '' : 's'}.`);
