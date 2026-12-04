// Builds the branded PDFs of the books (see tools/books.mjs): manual, Hub API guide, Positions API guide.
// Source: <book>/xwiki/<lang>/<chapter>.xwiki, texts and layout in <book>/book.json, brand in shared/.
// Chrome renders cover, contents and chapters; tools/pdfpost.py merges them and adds header/footer/bookmarks.
// Usage: npm run pdf                       (every book, both languages)
//        npm run pdf -- hub ro             (one book, one language; several books may be named)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { ROOT, SHARED_DIR, SHOTS_DIR, LANGS, launchOptions } from './config.mjs';
import { xwikiToHtml, plain } from './xwiki2html.mjs';
import { loadBooks, pickBooks, readSpec } from './books.mjs';

const BUILD = path.join(ROOT, 'out', 'build');
const url = f => 'file:///' + path.resolve(f).replace(/\\/g, '/');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const MARGIN = { top: '20mm', bottom: '16mm', left: '20mm', right: '20mm' };
const FONTS = Object.fromEntries(['500', '700'].map(w => [w, path.join(SHARED_DIR, 'fonts', `Manrope-${w}.ttf`)]));

const py = (mode, job) => {
  const f = path.join(BUILD, `${mode}.json`);
  fs.writeFileSync(f, JSON.stringify(job), 'utf8');
  return JSON.parse(execFileSync('python', ['-X', 'utf8', path.join(ROOT, 'tools', 'pdfpost.py'), mode, f], { encoding: 'utf8' }));
};
const doc = (lang, body, cls = '') => `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
<link rel="stylesheet" href="${url(path.join(SHARED_DIR, 'print.css'))}"></head><body class="${cls}">${body}</body></html>`;

// the values "{x}" in book.json texts can use
function vars(book) {
  const v = { version: book.version, date: book.date };
  if (book.id === 'manual') {
    // the web app build the screenshots show (written by npm run shoot)
    const f = path.join(SHOTS_DIR, 'webapp.json');
    const webapp = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
    if (!webapp.build) console.warn('  ! manual/screenshots/webapp.json missing – run npm run shoot (web app version not on the cover)');
    Object.assign(v, webapp);
  }
  const spec = readSpec(book);
  if (spec) v.api = spec.info.version;
  if (book.openapi?.url) v.host = new URL(book.openapi.url).origin;
  return v;
}

export async function buildPdfs(books, langs = Object.keys(LANGS)) {
  const browser = await chromium.launch(launchOptions());
  const page = await browser.newPage();
  const render = async (htmlFile, pdfFile, html, opts = {}) => {
    fs.writeFileSync(htmlFile, html, 'utf8');
    await page.goto(url(htmlFile), { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.pdf({ path: pdfFile, format: 'A4', printBackground: true, margin: MARGIN, ...opts });
  };

  // the original logo (SVG with gradients) -> a one-page vector PDF for the header
  fs.mkdirSync(BUILD, { recursive: true });
  const logoPdf = path.join(BUILD, 'logo-color.pdf');
  const logoHtml = path.join(BUILD, 'logo.html');
  fs.writeFileSync(logoHtml, `<html><body style="margin:0"><img src="${url(path.join(SHARED_DIR, 'assets', 'logo-color.svg'))}" style="width:657px;height:112.5px;display:block"></body></html>`);
  await page.goto(url(logoHtml), { waitUntil: 'networkidle' });
  await page.pdf({ path: logoPdf, width: '657px', height: '113px', printBackground: true, pageRanges: '1' });

  const results = [];
  for (const book of books) {
    const V = vars(book);
    for (const lang of langs) {
      const L = book[lang];
      // book-wide values first, then the language's own texts (e.g. {dateText})
      const fill = s => String(s).replace(/\{(\w+)\}/g, (m, k) => V[k] ?? (typeof L[k] === 'string' ? L[k] : m));
      const dir = path.join(BUILD, book.id, lang);
      fs.mkdirSync(dir, { recursive: true });
      const imgDir = ch => (book.images ? url(path.join(book.dir, book.images.replace('{chapter}', ch))) : '.');
      const sources = book.chapters.map((name, i) => {
        const src = fs.readFileSync(path.join(book.dir, 'xwiki', lang, `${name}.xwiki`), 'utf8');
        return { no: i + 1, name, ...xwikiToHtml(src, { lang, imgDir: imgDir(name), mode: 'print', chapterNo: i + 1 }) };
      });
      const label = h => `${h.num} ${h.plain}`;

      // 1) chapters: one PDF per chapter, or one PDF for the whole text (continuous)
      let parts;
      if (book.layout === 'continuous') {
        const pdf = path.join(dir, '10-text.pdf');
        await render(pdf.replace(/\.pdf$/, '.html'), pdf, doc(lang, sources.map(c => `<main class="chapter continuous">${c.html}</main>`).join('\n')));
        const all = sources.flatMap(c => c.headings.filter(h => h.level <= 2).map(h => ({ ...h, chapter: c })));
        const info = py('analyze', { files: [{ pdf, headings: all.map(label) }] })[pdf];
        all.forEach((h, k) => { h.page = info.headings[k]; });
        for (const c of sources) c.firstPage = all.find(h => h.chapter === c && h.level === 1).page;
        // page header: the chapter that started last on or before the page
        const pageHeaders = Array.from({ length: info.pages }, (_, p) => sources.filter(c => c.firstPage <= p).at(-1)?.title ?? '');
        parts = [{ pdf, pages: info.pages, pageHeaders: pageHeaders.map(plain),
          bookmarks: all.map(h => ({ level: h.level, title: label(h), page: h.page })) }];
        for (const c of sources) c.tocRows = c.headings.filter(h => h.level <= 2).map(h => ({ h, rel: all.find(x => x.id === h.id && x.chapter === c).page }));
      } else {
        parts = [];
        for (const c of sources) {
          const pdf = path.join(dir, `${String(c.no).padStart(2, '0')}-${c.name}.pdf`);
          await render(pdf.replace(/\.pdf$/, '.html'), pdf, doc(lang, `<main class="chapter">${c.html}</main>`));
          c.pdf = pdf;
        }
        const info = py('analyze', { files: sources.map(c => ({ pdf: c.pdf, headings: c.headings.map(label) })) });
        for (const c of sources) {
          const a = info[c.pdf];
          c.tocRows = c.headings.map((h, k) => ({ h, rel: a.headings[k] }));
          c.pages = a.pages;
          parts.push({
            pdf: c.pdf, pages: a.pages,
            header: book.header === 'title' ? plain(c.title) : `${String(c.no).padStart(2, '0')} — ${plain(c.title)}`,
            bookmark: `${c.no} ${plain(c.title)}`,
            bookmarks: c.tocRows.filter(x => x.h.level === 2).map(x => ({ level: 2, title: label(x.h), page: x.rel })),
          });
        }
      }

      // 2) contents (page numbers: cover = 1, contents from 2); rendered again if it needs more pages than assumed
      let tocPages = 1;
      const tocPdf = path.join(dir, '00-contents.pdf');
      for (let pass = 0; pass < 3; pass++) {
        const textStart = 1 + tocPages + 1;
        const rows = [];
        let p = textStart;
        for (const c of sources) {
          const start = book.layout === 'continuous' ? textStart + c.firstPage : p;
          const base = book.layout === 'continuous' ? textStart : start;
          rows.push(`<div class="toc-row l1"><span class="t"><span class="n">${c.no}</span>${esc(plain(c.title))}</span><span class="dots"></span><span class="p">${start}</span></div>`);
          if ((book.tocDepth ?? 2) >= 2) {
            for (const { h, rel } of c.tocRows.filter(x => x.h.level === 2)) {
              rows.push(`<div class="toc-row l2"><span class="t"><span class="n">${h.num}</span>${esc(h.plain)}</span><span class="dots"></span><span class="p">${base + rel}</span></div>`);
            }
          }
          if (book.layout !== 'continuous') p += c.pages;
        }
        await render(tocPdf.replace(/\.pdf$/, '.html'), tocPdf,
          doc(lang, `<main class="toc-page">${book.layout === 'continuous' ? `<div class="chapter-eyebrow">${esc(L.toc)}</div>` : `<h1>${esc(L.toc)}</h1>`}<div class="toc-list depth-${book.tocDepth ?? 2}">${rows.join('')}</div></main>`));
        const n = py('analyze', { files: [{ pdf: tocPdf }] })[tocPdf].pages;
        if (n === tocPages) break;
        tocPages = n;
      }

      // 3) cover (no page margins)
      const meta = Object.entries(L.meta).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(fill(v))}</td></tr>`).join('');
      const box = L.draft ? `<div class="box"><span class="ct-eyebrow">${esc(L.draftLabel)}</span><p>${esc(L.draft)}</p></div>` : '';
      const coverPdf = path.join(dir, '00-cover.pdf');
      await render(coverPdf.replace(/\.pdf$/, '.html'), coverPdf, doc(lang, `<div class="cover">
        <div class="hero"><div class="circle"></div><div class="dot"></div>
          <img class="logo" src="${url(path.join(SHARED_DIR, 'assets', 'logo-white.svg'))}" style="border:0;margin:0;border-radius:0">
          <div class="eyebrow">${esc(fill(L.eyebrow))}</div><h1 class="cover-title">${esc(fill(L.title))}</h1><div class="subtitle">${esc(fill(L.subtitle))}</div></div>
        <table class="meta"><tbody>${meta}</tbody></table>${box}
        <div class="foot"><span>${esc(fill(L.footerLeft))}</span><span>${esc(fill(L.dateText ?? ''))}</span></div></div>`), { margin: { top: 0, bottom: 0, left: 0, right: 0 } });

      // 4) merge + header/footer + bookmarks
      const out = path.join(ROOT, book.output.replace('{LANG}', lang.toUpperCase()).replace('{version}', book.version));
      fs.mkdirSync(path.dirname(out), { recursive: true });
      const res = py('assemble', {
        out, docName: fill(L.docName), title: fill(L.pdfTitle ?? L.docName), subject: fill(L.subtitle),
        pageNumbers: book.pageNumbers ?? 'n', logoPdf, fonts: FONTS,
        parts: [
          { pdf: coverPdf, cover: true },
          { pdf: tocPdf, header: L.toc, bookmark: L.toc },
          ...parts,
        ],
      });
      console.log(`  ✓ ${path.relative(ROOT, res.out)} (${res.pages} pages)`);
      results.push({ book: book.id, lang, out: res.out, pages: res.pages });
    }
  }
  await browser.close();
  return results;
}

// CLI: npm run pdf [-- <book…>] [en|ro]
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const langs = args.filter(a => a in LANGS);
  const books = pickBooks(loadBooks(), args.filter(a => !(a in LANGS)));
  await buildPdfs(books, langs.length ? langs : undefined);
}
