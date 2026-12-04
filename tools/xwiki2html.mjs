// Converts the XWiki 2.1 subset used in the books (manual/xwiki, api/*/xwiki) into HTML.
// Supported:
//   = headings =, 1. / * / 1*. / ** lists, |= tables |, {{code}} blocks, {{toc/}}
//   {{info}} / {{warning}} boxes, optionally with a title: {{info title="Access"}} (the box's eyebrow label)
//   (% class="steps" %) or (% class="checklist" %) on the line before a list / table: CSS class of that block
//   inline: **bold**, //italic//, ##mono##, {{{verbatim}}} (no markup inside, e.g. ##{{{https://host/x}}}##),
//           [[image:f||alt width]], [[label>>Page]] (bold in print), [[label>>mailto:…]] / [[label>>https:…]] (real link)
// mode 'web'  : for the XWiki look-alike preview
// mode 'print': for the PDF – chapter number in the headings, image widths relative to the text width
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// split a table row into cells; a "|" inside [[ ... ]] or {{{ ... }}} is not a cell border
function cells(row, head) {
  const out = [];
  let cur = '', link = 0, verb = false;
  for (let i = 0; i < row.length; i++) {
    if (!verb && row.startsWith('{{{', i)) { verb = true; cur += '{{{'; i += 2; continue; }
    if (verb && row.startsWith('}}}', i)) { verb = false; cur += '}}}'; i += 2; continue; }
    if (verb) { cur += row[i]; continue; }
    if (row.startsWith('[[', i)) { link++; cur += '[['; i++; continue; }
    if (row.startsWith(']]', i) && link) { link--; cur += ']]'; i++; continue; }
    if (row[i] === '|' && !link) {
      out.push(cur); cur = '';
      if (head && row[i + 1] === '=') i++;
      continue;
    }
    cur += row[i];
  }
  out.push(cur);
  return out;
}

// table cells are narrow: let long paths in code break after a slash
const breakPaths = h => h.replace(/<code>(.*?)<\/code>/g, (_, c) => `<code>${c.replace(/\/(?=[^/<])/g, '/<wbr>')}</code>`);

export const BOX_LABEL = { en: { info: 'Note', warning: 'Important' }, ro: { info: 'Notă', warning: 'Important' } };

// plain text of a heading (for the contents, bookmarks and the page search of pdfpost.py)
export const plain = s => s.replace(/\{\{\{(.*?)\}\}\}/g, '$1').replace(/\*\*|\/\/|##/g, '');

export function xwikiToHtml(src, { lang, imgDir = '.', mode = 'web', chapterNo = null }) {
  const inline = raw => {
    // 1) protect {{{verbatim}}}, then ##mono## (its content is not parsed further, as our sources expect)
    const keep = [];
    const hold = html => `\u0000${keep.push(html) - 1}\u0000`;
    let s = raw.replace(/\{\{\{(.*?)\}\}\}/g, (_, v) => hold(esc(v)));
    s = s.replace(/##(.+?)##/g, (_, v) => hold(`<code>${esc(v).replace(/\u0000(\d+)\u0000/g, (__, i) => keep[i])}</code>`));
    s = esc(s);
    s = s.replace(/\[\[image:([^|\]]+)(?:\|\|([^\]]*))?\]\]/g, (_, f, p = '') => {
      const alt = (p.match(/alt="([^"]*)"/) ?? [])[1] ?? '';
      const w = +((p.match(/width="(\d+)"/) ?? [])[1] ?? 0);
      const style = !w ? '' : mode === 'print' ? ` style="width:${Math.min(100, Math.round(w / 9))}%"` : ` style="width:${w}px"`;
      return hold(`<img src="${imgDir}/${f}" alt="${alt}"${style}>`);
    });
    s = s.replace(/\[\[([^\]]+?)&gt;&gt;([^\]]+)\]\]/g, (_, label, target) =>
      /^(mailto:|https?:)/.test(target) ? hold(`<a href="${target}">${label}</a>`)
        : mode === 'print' ? `<strong>${label}</strong>` : `<a href="#">${label}</a>`);
    s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\/\/(.+?)\/\//g, '<em>$1</em>');
    return s.replace(/\u0000(\d+)\u0000/g, (_, i) => keep[i]);
  };

  const out = [], headings = [];
  let title = '', list = null, table = null, box = null, h2 = 0, h3 = 0, cls = '', code = null;
  const attr = c => (c ? ` class="${c}"` : '');
  const flush = () => {
    if (list) {
      const sub = i => (i.sub.length ? `<ul>${i.sub.map(x => `<li>${x}</li>`).join('')}</ul>` : '');
      out.push(`<${list.tag}${attr(list.cls)}>${list.items.map(i => `<li>${i.text}${sub(i)}</li>`).join('')}</${list.tag}>`);
      list = null;
    }
    if (table) { out.push(`<table${attr(table.cls)}>${table.head ? `<thead>${table.head}</thead>` : ''}<tbody>${table.rows.join('')}</tbody></table>`); table = null; }
  };

  for (const l of src.replace(/\r/g, '').split('\n')) {
    let m;
    // {{code language="…"}} … {{/code}}: lines as they are
    if (code) { if (l.trim() === '{{/code}}') { out.push(`<pre class="code"><code>${esc(code.join('\n'))}</code></pre>`); code = null; } else code.push(l); continue; }
    if (/^\{\{code(\s[^}]*)?\}\}$/.test(l.trim())) { flush(); code = []; continue; }
    if ((m = l.match(/^\(%\s*class="([^"]*)"\s*%\)$/))) { flush(); cls = m[1]; continue; }
    if ((m = l.match(/^\{\{(info|warning)(?:\s+title="([^"]*)")?\}\}$/))) { flush(); box = { kind: m[1], title: m[2], start: out.length }; continue; }
    if (box && l === `{{/${box.kind}}}`) {
      flush();
      const inner = out.splice(box.start).join('');
      out.push(`<div class="box ${box.kind}message"><span class="ct-eyebrow">${box.title ? inline(box.title) : BOX_LABEL[lang][box.kind]}</span>${inner}</div>`);
      box = null; continue;
    }
    if (l.startsWith('{{toc')) { flush(); if (mode === 'web') out.push('%%TOC%%'); continue; }
    if ((m = l.match(/^(=+) (.+?) =+$/))) {
      flush();
      const n = m[1].length, text = m[2];
      let num = '';
      if (n === 1) { title = text; if (chapterNo != null) num = `${chapterNo}`; }
      if (n === 2) { h2++; h3 = 0; if (chapterNo != null) num = `${chapterNo}.${h2}`; }
      if (n === 3) { h3++; if (chapterNo != null) num = `${chapterNo}.${h2}.${h3}`; }
      const id = `h${chapterNo ?? ''}-${headings.length}`;
      headings.push({ level: n, text, plain: plain(text), num, id });
      out.push(`<h${n} id="${id}">${num ? `<span class="num">${num}</span> ` : ''}${inline(text)}</h${n}>`);
      continue;
    }
    if ((m = l.match(/^(1|\*)(\*?)\. (.*)$/)) || (m = l.match(/^(\*)(\*?) (.*)$/))) {
      if (table) flush();
      const tag = m[1] === '1' ? 'ol' : 'ul';
      if (m[2]) { list?.items.at(-1)?.sub.push(inline(m[3])); continue; }
      if (!list || list.tag !== tag) { flush(); list = { tag, items: [], cls }; cls = ''; }
      list.items.push({ text: inline(m[3]), sub: [] }); continue;
    }
    if (l.startsWith('|')) {
      if (list) flush();
      if (!table) { table = { head: '', rows: [], cls }; cls = ''; }
      if (l.startsWith('|=')) table.head = `<tr>${cells(l.slice(2), true).map(c => `<th>${inline(c)}</th>`).join('')}</tr>`;
      else table.rows.push(`<tr>${cells(l.slice(1), false).map(c => `<td>${breakPaths(inline(c))}</td>`).join('')}</tr>`);
      continue;
    }
    flush();
    if (l.trim()) out.push(`<p>${inline(l)}</p>`);
  }
  flush();
  const toc = `<div class="toc"><ul>${headings.filter(h => h.level === 2).map(h => `<li><a href="#${h.id}">${inline(h.text)}</a></li>`).join('')}</ul></div>`;
  return { html: out.join('\n').replace('%%TOC%%', toc), title, headings };
}
