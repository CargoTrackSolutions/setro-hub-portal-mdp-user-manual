import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAnonymizer } from './anon.mjs';
import { demoAnswer } from './demo-data.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const HUB_URL = (process.env.HUB_URL ?? 'https://test-hub.setreportal.ro/').replace(/\/?$/, '/');
export const STATE_FILE = path.join(ROOT, 'auth', 'state.json');      // session cookie – NOT to be committed
export const MANUAL_DIR = path.join(ROOT, 'manual');                    // the user manual: xwiki/, screenshots/, scenarios/, i18n/
export const SHARED_DIR = path.join(ROOT, 'shared');                    // brand: fonts, logos, print.css, brand.css
export const SHOTS_DIR = path.join(MANUAL_DIR, 'screenshots');
export const I18N_DIR = path.join(MANUAL_DIR, 'i18n');

// Portal language ids (localStorage key `hub.lang`, file i18n/<id>.json) -> suffix used in file names / XWiki
export const LANGS = { en: 'en_US', ro: 'ro_RO' };

// Browser: the installed Google Chrome by default. BROWSER=chromium uses Playwright's own Chromium instead.
export const BROWSER_CHANNEL = (process.env.BROWSER ?? 'chrome') === 'chromium' ? undefined : process.env.BROWSER ?? 'chrome';
export const launchOptions = (extra = {}) => ({ channel: BROWSER_CHANNEL, ...extra });

// One fixed window size so every screenshot has the same scale in the manual
export const VIEWPORT = { width: 1440, height: 900 };
// deviceScaleFactor 2: screenshots are printed in the PDF (≈ 300 dpi at the text width)
const CONTEXT = { viewport: VIEWPORT, deviceScaleFactor: 2, timezoneId: 'Europe/Bucharest' };

export function loadI18n(lang) {
  const f = path.join(I18N_DIR, `${LANGS[lang]}.json`);
  if (!fs.existsSync(f)) throw new Error(`Missing ${f} – run: npm run i18n`);
  return JSON.parse(fs.readFileSync(f, 'utf8'));
}

// t('Nav.vehicles') -> the label the portal shows in that language (so selectors work in EN and RO alike)
export function translator(dict) {
  return key => {
    const v = key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), dict);
    if (typeof v !== 'string') throw new Error(`i18n key not found: ${key}`);
    return v;
  };
}

// ---- Signed-in session -------------------------------------------------------------------------
// The portal rotates its refresh token (httpOnly cookie) on every full page load, and a token used
// twice ends the session. So: ONE context per run, in-app navigation instead of reloads, and the
// rotated cookie is written back to auth/state.json (saveSession) after each reload and at the end.

// READ-ONLY GUARD (default ON): the signed-in account must not be changed. Every request that could
// change data (anything but GET/HEAD/OPTIONS) is aborted in the browser, except the session refresh.
// Only ALLOW_WRITE=1 turns it off – never use that with the CargoTrack MDP account.
export const READONLY = process.env.ALLOW_WRITE !== '1';
export const blocked = [];

// PSEUDONYMISATION (default ON, ANON=0 turns it off): API answers are rewritten before the portal
// renders them – real company names, tax ids, plates, people... never reach a screenshot (see anon.mjs).
export const ANON = process.env.ANON !== '0';
const anonymizer = createAnonymizer(path.join(ROOT, 'auth', 'anon-map.json'));

// DEMO DATA (default ON, DEMO=0 turns it off): screens the account has no data for (fines, claims) get demo
// records in the browser – only when the real answer is empty (see demo-data.mjs). Requires ANON.
export const DEMO = process.env.DEMO !== '0';

export async function applyReadOnlyGuard(ctx) {
  if (!READONLY) console.warn('!! ALLOW_WRITE=1 – read-only guard is OFF');
  await ctx.route('**/*', async route => {
    const req = route.request();
    const m = req.method();
    const isApi = new URL(req.url()).pathname.startsWith('/api/');
    if (m === 'GET' && isApi && ANON) {
      try {
        const pathname = new URL(req.url()).pathname;
        // a demo record asked by id: answered here, never sent to the server
        const demoOne = DEMO && /[0-9a-f-]{36}$/.test(pathname) ? demoAnswer(pathname) : undefined;
        if (demoOne) return route.fulfill({ status: 200, json: demoOne, headers: { 'access-control-allow-origin': req.headers()['origin'] ?? '*', 'access-control-allow-credentials': 'true' } });
        const res = await route.fetch({ url: anonymizer.realUrl(req.url()) });
        const type = res.headers()['content-type'] ?? '';
        if (!type.includes('json')) return route.fulfill({ response: res });
        const body = anonymizer.json(await res.json(), req.url());
        const demo = DEMO && res.ok() ? demoAnswer(pathname, body) : undefined;
        return route.fulfill({ response: res, json: demo ?? body });
      } catch (e) {
        // never show a real answer by accident: fail the request instead
        console.warn(`  ! anonymiser failed for ${req.url()}: ${e.message}`);
        return route.abort('failed');
      }
    }
    if (!READONLY || ['GET', 'HEAD', 'OPTIONS'].includes(m) || (m === 'POST' && /\/refresh$/.test(new URL(req.url()).pathname))) return route.continue();
    blocked.push(`${m} ${req.url()}`);
    console.warn(`  ⛔ blocked (read-only): ${m} ${req.url()}`);
    return route.abort('blockedbyclient');
  });
}

export async function openSession(browser) {
  if (!fs.existsSync(STATE_FILE)) throw new Error('No saved session – run: npm run login');
  const ctx = await browser.newContext({ ...CONTEXT, storageState: JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) });
  await applyReadOnlyGuard(ctx);
  const page = await ctx.newPage();
  await page.goto(HUB_URL, { waitUntil: 'networkidle' });
  await assertSignedIn(page);
  await saveSession(ctx);
  return { ctx, page };
}

export async function saveSession(ctx) {
  const state = await ctx.storageState();
  if (state.cookies.some(c => c.name === 'refresh_token')) fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

export async function assertSignedIn(page) {
  if (/^\/(login|forgot-password)/.test(new URL(page.url()).pathname))
    throw new Error('Not signed in (session expired) – run: npm run login');
}

// Switch the UI language: one reload, in the same context; the rotated cookie is saved right away
export async function setLang(page, lang) {
  await page.evaluate(id => localStorage.setItem('hub.lang', id), LANGS[lang]);
  await page.reload({ waitUntil: 'networkidle' });
  await assertSignedIn(page);
  await saveSession(page.context());
}

// In-app navigation (Angular router), no page reload -> no token refresh
export async function spaGo(page, p) {
  const target = '/' + p.replace(/^\//, '');
  await page.evaluate(t => { history.pushState({}, '', t); dispatchEvent(new PopStateEvent('popstate', { state: {} })); }, target);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(300);
  await assertSignedIn(page);
}

// Logged-out context (sign-in pages) in the given language
export async function newPublicContext(browser, lang) {
  const ctx = await browser.newContext(CONTEXT);
  await ctx.addInitScript(id => { try { localStorage.setItem('hub.lang', id); } catch {} }, LANGS[lang]);
  return ctx;
}
