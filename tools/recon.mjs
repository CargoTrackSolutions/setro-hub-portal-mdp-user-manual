// Inventory: with the saved session, collects every in-app link and takes a full-page screenshot
// of each page in EN and RO -> out/recon/. Use it to plan chapters, not as final images.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { ROOT, LANGS, launchOptions, openSession, saveSession, setLang, spaGo, blocked } from './config.mjs';

const OUT = path.join(ROOT, 'out', 'recon');
const SKIP = /logout|sign-?out|deconect/i;
const norm = l => l.split(/[?#]/)[0].replace(/\/[0-9a-f-]{6,}(?=\/|$)/gi, '/:id').replace(/\/\d+(?=\/|$)/g, '/:id');

const browser = await chromium.launch(launchOptions({ headless: !process.env.HEADED }));
const { ctx, page } = await openSession(browser);
const routes = new Map();

try {
  for (const lang of Object.keys(LANGS)) {
    await setLang(page, lang);
    const queue = [new URL(page.url()).pathname];
    const seen = new Set();
    while (queue.length && seen.size < 80) {
      const p = queue.shift();
      if (seen.has(norm(p))) continue;
      seen.add(norm(p));
      await spaGo(page, p);
      const info = await page.evaluate(() => ({
        title: document.title,
        h: [...document.querySelectorAll('h1,h2,h3')].map(e => e.innerText.trim()).filter(Boolean).slice(0, 15),
        buttons: [...document.querySelectorAll('button,[role=tab]')].map(e => (e.innerText || e.getAttribute('aria-label') || '').trim()).filter(Boolean).slice(0, 40),
        links: [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')).filter(h => h.startsWith('/') && !h.startsWith('//')),
      }));
      for (const l of info.links) if (!SKIP.test(l) && !seen.has(norm(l)) && !queue.some(q => norm(q) === norm(l))) queue.push(l);
      const name = (p === '/' ? 'home' : p.slice(1).split(/[?#]/)[0].replace(/[\/:]/g, '_')).slice(0, 80);
      fs.mkdirSync(path.join(OUT, lang), { recursive: true });
      await page.screenshot({ path: path.join(OUT, lang, `${name}.png`), fullPage: true });
      const r = routes.get(norm(p)) ?? { route: norm(p), example: p };
      r[lang] = { title: info.title, headings: info.h, buttons: info.buttons };
      routes.set(norm(p), r);
      console.log(`[${lang}] ${p}  ${info.title}`);
    }
  }
} finally {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'routes.json'), JSON.stringify([...routes.values()], null, 2));
  console.log(`\n${routes.size} routes -> ${path.join(OUT, 'routes.json')}`);
  console.log(`Read-only guard: ${blocked.length} write request(s) blocked`);
  await saveSession(ctx).catch(() => {});
  await browser.close();
}
