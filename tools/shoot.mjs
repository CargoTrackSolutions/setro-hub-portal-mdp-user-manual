// Runs the scenarios in manual/scenarios/*.mjs in every language and writes
//   screenshots/<chapter>/<chapter>-<name>.<en|ro>.png
// Usage: npm run shoot                 (all scenarios)
//        npm run shoot -- vehicles      (only scenarios whose file name contains "vehicles")
//        $env:HEADED=1; npm run shoot   (watch it run)
// Signed-in scenarios share ONE session (see config.mjs: the refresh token rotates); go() navigates in-app.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { HUB_URL, ROOT, MANUAL_DIR, SHOTS_DIR, LANGS, loadI18n, translator, launchOptions,
  openSession, saveSession, setLang, spaGo, newPublicContext, blocked } from './config.mjs';

const filter = process.argv[2] ?? '';
const files = fs.readdirSync(path.join(MANUAL_DIR, 'scenarios')).filter(f => f.endsWith('.mjs') && f.includes(filter)).sort();
const scenarios = [];
for (const f of files) scenarios.push({ file: f, ...(await import(new URL(`../manual/scenarios/${f}`, import.meta.url))).default });

// CSS applied before every screenshot: no blinking caret, no animations
const STABLE_CSS = `*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}`;

function makeShot(page, sc, lang) {
  const dir = path.join(SHOTS_DIR, sc.chapter);
  fs.mkdirSync(dir, { recursive: true });
  // shot('list')                         -> the whole window
  // shot('form', { target: locator })    -> just one element (dialog, card...)
  // shot('add', { highlight: locator })  -> whole window with a red frame around the element
  // shot('x', { mask: [locator] })       -> grey boxes over personal data
  // area: 'content' (default) = without the sidebar, cut below the last content; 'window' = the whole window
  // shot('x', { target, maxHeight: 900 }) -> the element, cut after 900 CSS px (very long sections)
  return async (name, { target, highlight, mask, fullPage = false, pad = 8, area = 'content', maxHeight } = {}) => {
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.addStyleTag({ content: STABLE_CSS });
    let hl = false;
    if (highlight) {
      const b = await highlight.first().boundingBox();
      if (b) hl = await page.evaluate(({ b, pad }) => {
        const d = document.createElement('div');
        d.id = '__hl';
        Object.assign(d.style, { position: 'absolute', zIndex: 2147483647, pointerEvents: 'none',
          left: `${b.x + scrollX - pad}px`, top: `${b.y + scrollY - pad}px`, width: `${b.width + 2 * pad}px`,
          height: `${b.height + 2 * pad}px`, border: '3px solid #F58220', borderRadius: '8px' });   // CT Orange (brand: action / attention)
        document.body.appendChild(d);
        return true;
      }, { b, pad });
    }
    const file = path.join(dir, `${sc.chapter}-${name}.${lang}.png`);
    const opts = { path: file, mask, maskColor: '#9aa0a6', animations: 'disabled' };
    if (target && maxHeight) {
      const el = target.first();
      await el.scrollIntoViewIfNeeded();
      // sticky / fixed bars (top bar) would cover the element in a full-page clip: hidden for the shot
      const r = await el.evaluate(e => {
        for (const x of document.querySelectorAll('body *')) {
          const p = getComputedStyle(x).position;
          if ((p === 'sticky' || p === 'fixed') && !x.contains(e)) { x.dataset.shotHidden = x.style.visibility; x.style.visibility = 'hidden'; }
        }
        const b = e.getBoundingClientRect();
        return { x: b.left + scrollX, y: b.top + scrollY, width: b.width, height: b.height };
      });
      await page.screenshot({ ...opts, fullPage: true, clip: { ...r, height: Math.min(r.height, maxHeight) } });
      await page.evaluate(() => document.querySelectorAll('[data-shot-hidden]').forEach(x => { x.style.visibility = x.dataset.shotHidden; delete x.dataset.shotHidden; }));
    } else if (target) await target.first().screenshot(opts);
    else if (area === 'content') {
      const clip = await page.evaluate(({ fullPage }) => {
        // sidebar = the tall element at the left edge; content = everything to its right
        let el = document.elementFromPoint(8, innerHeight / 2), side = 0;
        while (el && el !== document.body) {
          const r = el.getBoundingClientRect();
          if (r.left <= 1 && r.width < innerWidth / 3 && r.height >= innerHeight * 0.9) side = r.right;
          el = el.parentElement;
        }
        let bottom = 0;
        for (const e of document.querySelectorAll('body *')) {
          const r = e.getBoundingClientRect(), s = getComputedStyle(e);
          // skip layout wrappers that are as tall as the window (min-height: 100vh)
          if (r.width && r.height && r.height < innerHeight * 0.95 && r.left >= side - 1 && s.visibility !== 'hidden' && s.display !== 'none')
            bottom = Math.max(bottom, r.bottom + scrollY);
        }
        const maxH = fullPage ? document.documentElement.scrollHeight : innerHeight;
        return { x: side, y: 0, width: innerWidth - side, height: Math.min(maxH, Math.ceil(bottom + 16)) };
      }, { fullPage });
      await page.screenshot({ ...opts, clip, fullPage });
    } else await page.screenshot({ ...opts, fullPage });
    if (hl) await page.evaluate(() => document.getElementById('__hl')?.remove());
    console.log(`  ✓ ${path.relative(ROOT, file)}`);
  };
}

async function runOne(page, sc, lang, go) {
  console.log(`[${lang}] ${sc.file}`);
  try {
    await sc.run({ page, lang, t: translator(loadI18n(lang)), shot: makeShot(page, sc, lang), go });
    return true;
  } catch (e) {
    const err = path.join(ROOT, 'out', 'errors', `${sc.file}.${lang}.png`);
    fs.mkdirSync(path.dirname(err), { recursive: true });
    await page.screenshot({ path: err }).catch(() => {});
    console.error(`  ✗ ${e.message.split('\n')[0]}\n    page state: ${err}`);
    return false;
  }
}

// The web app the screenshots were taken of: the build (hash of main-*.js), its release date
// (Last-Modified) and the API version on the top bar -> screenshots/webapp.json (shown on the PDF cover)
async function recordWebApp(page) {
  try {
    const info = await page.evaluate(() => ({
      main: [...document.scripts].map(s => s.src).find(s => /\/main-[\w-]+\.js$/.test(s)),
      api: (document.body.innerText.match(/\bAPI\s+(\d+\.\d+\.\d+)/) ?? [])[1],
    }));
    if (!info.main) return;
    const res = await page.request.head(info.main);
    const lm = res.headers()['last-modified'];
    const d = lm ? new Date(lm) : null;
    const released = d ? `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}` : '';
    const build = info.main.match(/main-([\w-]+)\.js$/)[1];
    const data = { url: HUB_URL, build, released, api: info.api ?? '', shotAt: new Date().toISOString() };
    fs.writeFileSync(path.join(SHOTS_DIR, 'webapp.json'), JSON.stringify(data, null, 2));
    console.log(`Web app: build ${build} (${released}), API ${data.api}`);
  } catch (e) { console.warn(`  ! web app version not recorded: ${e.message}`); }
}

// One browser per language, started with that UI language (--lang): the browser's own texts
// (file picker "Choose files", date pickers) then match the portal language in the screenshot.
// The session continues through auth/state.json (saveSession after every reload).
const CHROME_LANG = { en: 'en-US', ro: 'ro' };
let failed = 0;
try {
  for (const lang of Object.keys(LANGS)) {
    const browser = await chromium.launch(launchOptions({ headless: !process.env.HEADED, args: [`--lang=${CHROME_LANG[lang]}`] }));
    try {
      // 1) logged-out chapters (sign-in, forgot password): a fresh context
      for (const sc of scenarios.filter(s => s.auth === false)) {
        const ctx = await newPublicContext(browser, lang);
        const page = await ctx.newPage();
        const go = p => page.goto(HUB_URL + p.replace(/^\//, ''), { waitUntil: 'networkidle' });
        if (!(await runOne(page, sc, lang, go))) failed++;
        await ctx.close();
      }
      // 2) signed-in chapters: one session, in-app navigation
      const signedIn = scenarios.filter(s => s.auth !== false);
      if (signedIn.length) {
        const { ctx, page } = await openSession(browser);
        try {
          await setLang(page, lang);
          if (lang === Object.keys(LANGS)[0]) await recordWebApp(page);
          for (const sc of signedIn) {
            await spaGo(page, '/mdp/home');
            if (!(await runOne(page, sc, lang, p => spaGo(page, p)))) failed++;
          }
        } finally {
          await saveSession(ctx).catch(() => {});
        }
      }
    } finally {
      await browser.close();
    }
  }
} finally {
  console.log(`Read-only guard: ${blocked.length} write request(s) blocked`);
}
process.exitCode = failed ? 1 : 0;
