// Probe (read-only): which JSON fields do the API answers carry? Prints the field paths per endpoint,
// and writes one sample answer per endpoint to out/api-samples/ (local only, holds real data).
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { ROOT, launchOptions, openSession, saveSession, spaGo } from './config.mjs';

const pages = process.argv.slice(2).length ? process.argv.slice(2) : ['/mdp/clients', '/mdp/vehicles'];
const OUT = path.join(ROOT, 'out', 'api-samples');
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch(launchOptions());
const { ctx, page } = await openSession(browser);
const seen = new Map();
page.on('response', async r => {
  if (r.request().method() !== 'GET' || !(r.headers()['content-type'] ?? '').includes('json') || !r.url().includes('/api/')) return;
  try {
    const u = new URL(r.url());
    const key = u.pathname.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, ':id');
    if (seen.has(key)) return;
    const body = await r.json();
    seen.set(key, body);
    fs.writeFileSync(path.join(OUT, key.replace(/[\/:]/g, '_') + '.json'), JSON.stringify(body, null, 2));
  } catch {}
});
await page.reload({ waitUntil: 'networkidle' });   // to catch the start-up answers (/me, /partner ...)
await saveSession(ctx);
for (const p of pages) await spaGo(page, p);
const paths = (o, pre = '') => o && typeof o === 'object'
  ? (Array.isArray(o) ? (o.length ? paths(o[0], pre + '[]') : []) : Object.entries(o).flatMap(([k, v]) => paths(v, pre ? `${pre}.${k}` : k)))
  : [`${pre}: ${typeof o}`];
for (const [k, v] of seen) console.log(`\n## ${k}\n  ` + [...new Set(paths(v))].join('\n  '));
await saveSession(ctx);
await browser.close();
