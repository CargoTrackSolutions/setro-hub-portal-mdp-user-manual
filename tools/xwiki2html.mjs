// Converts the XWiki 2.1 subset used in xwiki/<lang>/*.xwiki into HTML.
// Supported: = headings =, 1. / * / 1*. lists, |= tables |, [[image:f||alt width]], [[label>>Page]],
// **bold**, //italic//, ##mono##, {{info}} / {{warning}} boxes, {{code}} blocks, {{toc/}}.
// mode 'web'  : for the XWiki look-alike preview
// mode 'print': for the PDF – chapter number in the headings, image widths relative to the text width
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// split a table row into cells; a "|" inside [[ ... ]] (link / image parameters) is not a cell border
function cells(row, head) {
  const out = [];
  let cur = '', depth = 0;
  for (let i = 0; i < row.length; i++) {
    if (row.startsWith('[[', i)) { depth++; cur += '[['; i++; continue; }
    if (row.startsWith(']]', i) && depth) { depth--; cur += ']]'; i++; continue; }
    if (row[i] === '|' && !depth) {
      out.push(cur); cur = '';
      if (head && row[i + 1] === '=') i++;
      continue;
    }
    cur += row[i];
  }
  out.push(cur);
  return out;
}

export const BOX_LABEL = { en: { info: 'Note', warning: 'Important' }, ro: { info: 'Notă', warning: 'Important' } };

export function xwikiToHtml(src, { lang, imgDir, mode = 'web', chapterNo = null }) {
  const inline = s => {
    s = esc(s);
    s = s.replace(/\[\[image:([^|\]]+)(?:\|\|([^\]]*))?\]\]/g, (_, f, p = '') => {
      const alt = (p.match(/alt="([^"]*)"/) ?? [])[1] ?? '';
      const w = +((p.match(/width="(\d+)"/) ?? [])[1] ?? 0);
      const style = !w ? '' : mode === 'print' ? ` style="width:${Math.min(100, Math.round(w / 9))}%"` : ` style="width:${w}px"`;
      return `<img src="${imgDir}/${f}" alt="${alt}"${style}>`;
    });
    s = s.replace(/\[\[([^>\]]+)&gt;&gt;([^\]]+)\]\]/g, mode === 'print' ? '<strong>$1</strong>' : '<a href="#">$1</a>');
    return s.replace(/##(.+?)##/g, '<code>$1</code>').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\/\/(.+?)\/\//g, '<em>$1</em>');
  };

  const out = [], headings = [];
  let title = '', list = null, table = null, box = null, h2 = 0, h3 = 0;
  const flush = () => {
    if (list) { out.push(`<${list.tag}>${list.items.map(i => `<li>${i.text}${i.sub.length ? `<ul>${i.sub.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}</li>`).join('')}</${list.tag}>`); list = null; }
    if (table) { out.push(`<table>${table.head ? `<thead>${table.head}</thead>` : ''}<tbody>${table.rows.join('')}</tbody></table>`); table = null; }
  };

  let code = null;
  for (const l of src.replace(/\r/g, '').split('\n')) {
    let m;
    // {{code language="…"}} … {{/code}}: lines as they are
    if (code) { if (l.trim() === '{{/code}}') { out.push(`<pre class="code"><code>${esc(code.join('\n'))}</code></pre>`); code = null; } else code.push(l); continue; }
    if (/^\{\{code(\s[^}]*)?\}\}$/.test(l.trim())) { flush(); code = []; continue; }
    if ((m = l.match(/^\{\{(info|warning)\}\}$/))) { flush(); box = { kind: m[1], start: out.length }; continue; }
    if (box && l === `{{/${box.kind}}}`) {
      flush();
      const inner = out.splice(box.start).join('');
      out.push(`<div class="box ${box.kind}message"><span class="ct-eyebrow">${BOX_LABEL[lang][box.kind]}</span>${inner}</div>`);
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
      const id = `h-${headings.length}`;
      headings.push({ level: n, text, num, id });
      out.push(`<h${n} id="${id}">${num ? `<span class="num">${num}</span> ` : ''}${inline(text)}</h${n}>`);
      continue;
    }
    if ((m = l.match(/^(1|\*)(\*?)\. (.*)$/)) || (m = l.match(/^(\*) ()(.*)$/))) {
      if (table) flush();
      const tag = m[1] === '1' ? 'ol' : 'ul';
      if (m[2]) { list?.items.at(-1)?.sub.push(inline(m[3])); continue; }
      if (!list || list.tag !== tag) { flush(); list = { tag, items: [] }; }
      list.items.push({ text: inline(m[3]), sub: [] }); continue;
    }
    if (l.startsWith('|')) {
      if (list) flush();
      table ??= { head: '', rows: [] };
      if (l.startsWith('|=')) table.head = `<tr>${cells(l.slice(2), true).map(c => `<th>${inline(c)}</th>`).join('')}</tr>`;
      else table.rows.push(`<tr>${cells(l.slice(1), false).map(c => `<td>${inline(c)}</td>`).join('')}</tr>`);
      continue;
    }
    flush();
    if (l.trim()) out.push(`<p>${inline(l)}</p>`);
  }
  flush();
  const toc = `<div class="toc"><ul>${headings.filter(h => h.level === 2).map(h => `<li><a href="#${h.id}">${inline(h.text)}</a></li>`).join('')}</ul></div>`;
  return { html: out.join('\n').replace('%%TOC%%', toc), title, headings };
}
