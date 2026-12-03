// Downloads the portal's own EN/RO translations and builds an EN<->RO glossary (the manual uses the same terms as the UI).
// i18n/<id>.json = the app texts merged with the feature scopes (i18n/<scope>/<id>.json on the portal; keys "<scope>.*").
import fs from 'node:fs';
import path from 'node:path';
import { HUB_URL, I18N_DIR, LANGS } from './config.mjs';

const SCOPES = ['mdp', 'platform'];   // feature translation scopes loaded lazily by the portal

async function get(url) {
  const res = await fetch(url);
  const text = await res.text();
  if (!res.ok || !text.trimStart().startsWith('{')) throw new Error(`${url}: HTTP ${res.status} / not JSON`);
  return JSON.parse(text);
}

fs.mkdirSync(I18N_DIR, { recursive: true });
const dicts = {};
for (const [lang, id] of Object.entries(LANGS)) {
  const d = await get(`${HUB_URL}i18n/${id}.json`);
  for (const s of SCOPES) d[s] = await get(`${HUB_URL}i18n/${s}/${id}.json`);
  dicts[lang] = d;
  fs.writeFileSync(path.join(I18N_DIR, `${id}.json`), JSON.stringify(d, null, 2), 'utf8');
}

const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) =>
  v && typeof v === 'object' ? flat(v, `${p}${k}.`) : [[`${p}${k}`, String(v)]]);
const ro = Object.fromEntries(flat(dicts.ro));
const q = s => `"${(s ?? '').replace(/"/g, '""')}"`;
const rows = flat(dicts.en).map(([k, en]) => [k, en, ro[k]]);
fs.writeFileSync(path.join(I18N_DIR, 'glossary.csv'),
  '﻿key,en,ro\n' + rows.map(r => r.map(q).join(',')).join('\n'), 'utf8');
console.log(`i18n: ${rows.length} keys -> ${path.join(I18N_DIR, 'glossary.csv')}`);
const missing = rows.filter(r => !r[2]).map(r => r[0]);
if (missing.length) console.log(`Missing in RO (${missing.length}):`, missing.slice(0, 20).join(', '));
