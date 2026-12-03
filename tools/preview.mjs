// Local preview of the manual: converts the XWiki 2.1 subset we use into HTML styled with xwiki/brand.css,
// writes out/preview/<lang>/<chapter>.html and a PDF/PNG of it. Usage: npm run preview [-- chapter]
// (A preview only – the real rendering is XWiki's; the class names mimic XWiki's so brand.css works in both.)
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { ROOT, SHOTS_DIR, LANGS, launchOptions } from './config.mjs';

const filter = process.argv[2] ?? '';
const css = fs.readFileSync(path.join(ROOT, 'xwiki', 'brand.css'), 'utf8');
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const LABEL = { en: { info: 'Note', warning: 'Important', guide: 'SETRo Hub · User manual' }, ro: { info: 'Notă', warning: 'Important', guide: 'SETRo Hub · Manual de utilizare' } };

function inline(s, imgDir) {
  s = esc(s);
  s = s.replace(/\[\[image:([^|\]]+)(?:\|\|([^\]]*))?\]\]/g, (_, f, p = '') => {
    const alt = (p.match(/alt="([^"]*)"/) ?? [])[1] ?? '';
    const w = (p.match(/width="(\d+)"/) ?? [])[1];
    return `<img src="${imgDir}/${f}" alt="${alt}"${w ? ` style="width:${w}px"` : ''}>`;
  });
  s = s.replace(/\[\[([^>\]]+)&gt;&gt;([^\]]+)\]\]/g, '<a href="#">$1</a>');
  s = s.replace(/##(.+?)##/g, '<tt>$1</tt>').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\/\/(.+?)\/\//g, '<em>$1</em>');
  return s;
}

function toHtml(src, lang, imgDir) {
  const lines = src.replace(/\r/g, '').split('\n');
  const out = [], toc = [];
  let list = null, table = null, box = null;
  const flush = () => {
    if (list) { out.push(`<${list.tag}>${list.items.map(i => `<li>${i.text}${i.sub.length ? `<ul>${i.sub.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}</li>`).join('')}</${list.tag}>`); list = null; }
    if (table) { out.push(`<table>${table.join('')}</table>`); table = null; }
  };
  for (const l of lines) {
    let m;
    if ((m = l.match(/^\{\{(info|warning)\}\}$/))) { flush(); box = { kind: m[1], start: out.length }; continue; }
    if (box && l === `{{/${box.kind}}}`) {
      flush();
      const inner = out.splice(box.start).join('');
      out.push(`<div class="box ${box.kind}message"><span class="ct-eyebrow">${LABEL[lang][box.kind]}</span>${inner}</div>`);
      box = null; continue;
    }
    if (l.startsWith('{{toc')) { flush(); out.push('%%TOC%%'); continue; }
    if ((m = l.match(/^(=+) (.+?) =+$/))) {
      flush();
      const n = m[1].length, id = 'h' + toc.length;
      if (n === 2) toc.push({ id, text: m[2] });
      out.push(`<h${n} id="${id}">${inline(m[2], imgDir)}</h${n}>`); continue;
    }
    if ((m = l.match(/^(1|\*)(\*?)\. (.*)$/)) || (m = l.match(/^(\*) ()(.*)$/))) {
      if (table) flush();
      const tag = m[1] === '1' ? 'ol' : 'ul';
      if (m[2]) { list?.items.at(-1)?.sub.push(inline(m[3], imgDir)); continue; }
      if (!list || list.tag !== tag) { flush(); list = { tag, items: [] }; }
      list.items.push({ text: inline(m[3], imgDir), sub: [] }); continue;
    }
    if (l.startsWith('|')) {
      if (list) flush();
      table ??= [];
      const head = l.startsWith('|=');
      const cells = l.slice(head ? 2 : 1).split(head ? '|=' : '|');
      table.push(`<tr>${cells.map(c => head ? `<th>${inline(c, imgDir)}</th>` : `<td>${inline(c, imgDir)}</td>`).join('')}</tr>`); continue;
    }
    flush();
    if (l.trim()) out.push(`<p>${inline(l, imgDir)}</p>`);
  }
  flush();
  const tocHtml = `<div class="toc"><ul>${toc.map(t => `<li><a href="#${t.id}">${t.text}</a></li>`).join('')}</ul></div>`;
  return out.join('\n').replace('%%TOC%%', tocHtml);
}

const browser = await chromium.launch(launchOptions());
for (const lang of Object.keys(LANGS)) {
  const dir = path.join(ROOT, 'xwiki', lang);
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.xwiki') && f.includes(filter))) {
    const chapter = f.replace(/\.xwiki$/, '');
    const outDir = path.join(ROOT, 'out', 'preview', lang);
    fs.mkdirSync(outDir, { recursive: true });
    const imgDir = path.relative(outDir, path.join(SHOTS_DIR, chapter)).replace(/\\/g, '/');
    const body = toHtml(fs.readFileSync(path.join(dir, f), 'utf8'), lang, imgDir);
    const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${chapter}</title><style>${css}
      body{margin:0;background:#fff} .page{max-width:960px;margin:0 auto;padding:28px 40px 60px}
      .ct-header{display:flex;justify-content:space-between;align-items:center;font:700 11px Manrope,Arial;letter-spacing:.12em;text-transform:uppercase;color:#60697B;border-bottom:1px solid #E3EAF6;padding-bottom:10px;margin-bottom:26px}
      .ct-header b{color:#F58220}</style></head>
      <body><div class="page"><div class="ct-header"><span>${LABEL[lang].guide}</span><span><b>●</b> CargoTrack</span></div>
      <div class="ct-manual">${body}</div></div></body></html>`;
    const file = path.join(outDir, `${chapter}.html`);
    fs.writeFileSync(file, html, 'utf8');
    const page = await browser.newPage({ viewport: { width: 1040, height: 900 } });
    await page.goto('file:///' + file.replace(/\\/g, '/'), { waitUntil: 'networkidle' });
    await page.screenshot({ path: file.replace(/\.html$/, '.png'), fullPage: true });
    await page.pdf({ path: file.replace(/\.html$/, '.pdf'), format: 'A4', printBackground: true, margin: { top: '18mm', bottom: '14mm', left: '12mm', right: '12mm' } });
    await page.close();
    console.log(`  ✓ ${path.relative(ROOT, file)} (+ .png, .pdf)`);
  }
}
await browser.close();
