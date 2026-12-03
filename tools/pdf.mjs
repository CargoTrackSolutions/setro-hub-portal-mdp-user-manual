// Builds the branded PDF manual per language: dist/SETRo-Hub-User-Manual-<EN|RO>.pdf
// Source: xwiki/<lang>/<chapter>.xwiki (order and cover texts in pdf/manual.json), screenshots/<chapter>/*.<lang>.png
// Chrome renders cover, contents and chapters; tools/pdfpost.py merges them and adds header/footer/bookmarks.
// Usage: npm run pdf            (both languages)
//        npm run pdf -- ro      (one language)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
import { ROOT, SHOTS_DIR, LANGS, launchOptions } from './config.mjs';
import { xwikiToHtml } from './xwiki2html.mjs';

const PDF_DIR = path.join(ROOT, 'pdf');
const BUILD = path.join(PDF_DIR, '.build');
const DIST = path.join(ROOT, 'dist');
const manual = JSON.parse(fs.readFileSync(path.join(PDF_DIR, 'manual.json'), 'utf8'));
const langs = process.argv[2] ? [process.argv[2]] : Object.keys(LANGS);
// the web app build the screenshots show (written by npm run shoot)
const WEBAPP_FILE = path.join(SHOTS_DIR, 'webapp.json');
const webapp = fs.existsSync(WEBAPP_FILE) ? JSON.parse(fs.readFileSync(WEBAPP_FILE, 'utf8')) : {};
if (!webapp.build) console.warn('  ! screenshots/webapp.json missing – run npm run shoot (web app version not on the cover)');
const fill = s => s.replace(/\{(\w+)\}/g, (_, k) => manual[k] ?? webapp[k] ?? '?');
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const url = f => 'file:///' + f.replace(/\\/g, '/');
const py = (mode, job) => {
  const f = path.join(BUILD, `${mode}.json`);
  fs.writeFileSync(f, JSON.stringify(job), 'utf8');
  return JSON.parse(execFileSync('python', ['-X', 'utf8', path.join(ROOT, 'tools', 'pdfpost.py'), mode, f], { encoding: 'utf8' }));
};
const MARGIN = { top: '20mm', bottom: '16mm', left: '20mm', right: '20mm' };

const doc = (lang, body, cls = '') => `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
<link rel="stylesheet" href="../../print.css"></head><body class="${cls}">${body}</body></html>`;

const browser = await chromium.launch(launchOptions());
const page = await browser.newPage();
async function render(htmlFile, pdfFile, html, opts = {}) {
  fs.writeFileSync(htmlFile, html, 'utf8');
  await page.goto(url(htmlFile), { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: pdfFile, format: 'A4', printBackground: true, margin: MARGIN, ...opts });
}

// the original logo (SVG with gradients) -> a one-page vector PDF for the header
fs.mkdirSync(BUILD, { recursive: true });
const logoPdf = path.join(BUILD, 'logo-color.pdf');
const logoHtml = path.join(BUILD, 'logo.html');
fs.writeFileSync(logoHtml, `<html><body style="margin:0"><img src="../assets/logo-color.svg" style="width:657px;height:112.5px;display:block"></body></html>`);
await page.goto(url(logoHtml), { waitUntil: 'networkidle' });
await page.pdf({ path: logoPdf, width: '657px', height: '113px', printBackground: true, pageRanges: '1' });

fs.mkdirSync(DIST, { recursive: true });
for (const lang of langs) {
  const L = manual[lang];
  const dir = path.join(BUILD, lang);
  fs.mkdirSync(dir, { recursive: true });

  // 1) chapters
  const chapters = [];
  for (const [i, name] of manual.chapters.entries()) {
    const src = fs.readFileSync(path.join(ROOT, 'xwiki', lang, `${name}.xwiki`), 'utf8');
    const imgDir = path.relative(dir, path.join(SHOTS_DIR, name)).replace(/\\/g, '/');
    const { html, title, headings } = xwikiToHtml(src, { lang, imgDir, mode: 'print', chapterNo: i + 1 });
    const pdf = path.join(dir, `${String(i + 1).padStart(2, '0')}-${name}.pdf`);
    await render(pdf.replace(/\.pdf$/, '.html'), pdf, doc(lang, `<main class="chapter">${html}</main>`));
    chapters.push({ no: i + 1, name, title, headings, pdf });
  }
  const info = py('analyze', { files: chapters.map(c => ({ pdf: c.pdf, headings: c.headings.map(h => `${h.num} ${h.text}`.replace(/\*\*|\/\/|##/g, '')) })) });

  // 2) contents (page numbers: cover = 1, contents from 2); rendered twice if it needs more pages than assumed
  let tocPages = 1, tocPdf = path.join(dir, '00-contents.pdf');
  for (let pass = 0; pass < 3; pass++) {
    let p = 1 + tocPages + 1;
    const rows = [];
    for (const c of chapters) {
      const a = info[c.pdf];
      rows.push(`<div class="toc-row l1"><span class="t"><span class="n">${c.no}</span>${esc(c.title)}</span><span class="dots"></span><span class="p">${p}</span></div>`);
      c.headings.forEach((h, k) => {
        if (h.level === 2) rows.push(`<div class="toc-row l2"><span class="t"><span class="n">${h.num}</span>${esc(h.text.replace(/\*\*|\/\//g, ''))}</span><span class="dots"></span><span class="p">${p + a.headings[k]}</span></div>`);
      });
      c.startPage = p;
      p += a.pages;
    }
    await render(tocPdf.replace(/\.pdf$/, '.html'), tocPdf, doc(lang, `<main class="toc-page"><h1>${L.toc}</h1><div class="toc-list">${rows.join('')}</div></main>`));
    const n = py('analyze', { files: [{ pdf: tocPdf }] })[tocPdf].pages;
    if (n === tocPages) break;
    tocPages = n;
  }

  // 3) cover (no page margins)
  const meta = Object.entries(L.meta).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(fill(v))}</td></tr>`).join('');
  const coverPdf = path.join(dir, '00-cover.pdf');
  await render(coverPdf.replace(/\.pdf$/, '.html'), coverPdf, doc(lang, `<div class="cover">
    <div class="hero"><div class="circle"></div><div class="dot"></div>
      <img class="logo" src="../../assets/logo-white.svg" style="border:0;margin:0;border-radius:0">
      <div class="eyebrow">${esc(L.eyebrow)}</div><h1 class="cover-title">${esc(L.title)}</h1><div class="subtitle">${esc(L.subtitle)}</div></div>
    <table class="meta"><tbody>${meta}</tbody></table>
    <div class="box"><span class="ct-eyebrow">${esc(L.draftLabel)}</span><p>${esc(L.draft)}</p></div>
    <div class="foot"><span>${esc(L.footerLeft)}</span><span>${esc(L.dateText)}</span></div></div>`), { margin: { top: 0, bottom: 0, left: 0, right: 0 } });

  // 4) merge + header/footer + bookmarks
  const out = path.join(DIST, `SETRo-Hub-User-Manual-${lang.toUpperCase()}.pdf`);
  const res = py('assemble', {
    out, docName: L.docName, title: `${L.title} – ${L.docName.split('·')[1].trim()}`, subject: L.subtitle,
    logoPdf, fonts: Object.fromEntries(['500', '700'].map(w => [w, path.join(PDF_DIR, 'fonts', `Manrope-${w}.ttf`)])),
    parts: [
      { pdf: coverPdf, cover: true },
      { pdf: tocPdf, header: L.toc, bookmark: L.toc },
      ...chapters.map(c => ({
        pdf: c.pdf, header: `${String(c.no).padStart(2, '0')} — ${c.title}`, bookmark: `${c.no} ${c.title}`,
        bookmarks: c.headings.map((h, k) => ({ h, k })).filter(x => x.h.level === 2)
          .map(x => ({ level: 2, title: `${x.h.num} ${x.h.text.replace(/\*\*|\/\//g, '')}`, page: info[c.pdf].headings[x.k] })),
      })),
    ],
  });
  console.log(`  ✓ ${path.relative(ROOT, res.out)} (${res.pages} pages)`);
}
await browser.close();
