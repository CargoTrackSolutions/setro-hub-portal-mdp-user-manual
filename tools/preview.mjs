// Local preview of the XWiki pages: converts the XWiki 2.1 subset we use into HTML styled with shared/brand.css,
// writes out/preview/<book>/<lang>/<chapter>.html and a PNG of it.
// Usage: npm run preview [-- <book…>] [chapter-filter]     e.g. npm run preview -- manual clients
// (A preview only – the real rendering is XWiki's; the class names mimic XWiki's so brand.css works in both.)
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { ROOT, SHARED_DIR, LANGS, launchOptions } from './config.mjs';
import { loadBooks } from './books.mjs';
import { xwikiToHtml } from './xwiki2html.mjs';

const all = loadBooks();
const isBook = a => all.some(b => b.id === a || b.rel === a || b.rel.endsWith('/' + a) || b.id.startsWith(a + '-'));
const args = process.argv.slice(2);
const wanted = args.filter(isBook);
const filter = args.find(a => !isBook(a)) ?? '';
const books = wanted.length ? all.filter(b => wanted.some(w => b.id === w || b.rel === w || b.rel.endsWith('/' + w) || b.id.startsWith(w + '-'))) : all;

const css = fs.readFileSync(path.join(SHARED_DIR, 'brand.css'), 'utf8');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const browser = await chromium.launch(launchOptions());
for (const book of books) {
  for (const lang of Object.keys(LANGS)) {
    const guide = book[lang].docName.replace(/\s*·\s*v\{version\}$/, '').replace('{version}', book.version);
    for (const chapter of book.chapters.filter(c => c.includes(filter))) {
      const src = path.join(book.dir, 'xwiki', lang, `${chapter}.xwiki`);
      if (!fs.existsSync(src)) { console.warn(`  ! missing ${path.relative(ROOT, src)}`); continue; }
      const outDir = path.join(ROOT, 'out', 'preview', book.id, lang);
      fs.mkdirSync(outDir, { recursive: true });
      const imgDir = book.images ? path.relative(outDir, path.join(book.dir, book.images.replace('{chapter}', chapter))).replace(/\\/g, '/') : '.';
      const { html: body, title } = xwikiToHtml(fs.readFileSync(src, 'utf8'), { lang, imgDir, mode: 'web' });
      const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${esc(title ?? chapter)}</title><style>${css}
        body{margin:0;background:#fff} .page{max-width:960px;margin:0 auto;padding:28px 40px 60px}
        .ct-header{display:flex;justify-content:space-between;align-items:center;font:700 11px Manrope,Arial;letter-spacing:.12em;text-transform:uppercase;color:#60697B;border-bottom:1px solid #E3EAF6;padding-bottom:10px;margin-bottom:26px}
        .ct-header b{color:#F58220}</style></head>
        <body><div class="page"><div class="ct-header"><span>${esc(guide)}</span><span><b>●</b> CargoTrack</span></div>
        <div class="ct-manual">${body}</div></div></body></html>`;
      const file = path.join(outDir, `${chapter}.html`);
      fs.writeFileSync(file, html, 'utf8');
      const page = await browser.newPage({ viewport: { width: 1040, height: 900 } });
      await page.goto('file:///' + file.replace(/\\/g, '/'), { waitUntil: 'networkidle' });
      await page.screenshot({ path: file.replace(/\.html$/, '.png'), fullPage: true });
      await page.close();
      console.log(`  ✓ ${path.relative(ROOT, file)} (+ .png)`);
    }
  }
}
await browser.close();
