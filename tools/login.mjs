// Opens a visible browser; you sign in by hand (password + second factor).
// When the portal leaves /login, the session is saved to auth/state.json and reused by recon/shoot.
// Optional: HUB_USER / HUB_PASS env vars pre-fill the form (never commit them).
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { HUB_URL, STATE_FILE, VIEWPORT, launchOptions } from './config.mjs';

const browser = await chromium.launch(launchOptions({ headless: false }));
const ctx = await browser.newContext({ viewport: VIEWPORT });
const page = await ctx.newPage();
await page.goto(HUB_URL + 'login');

if (process.env.HUB_USER) await page.getByRole('textbox').first().fill(process.env.HUB_USER);
if (process.env.HUB_PASS) await page.locator('input[type=password]').fill(process.env.HUB_PASS);

console.log('Sign in in the browser window (incl. the second factor). Waiting up to 5 minutes...');
await page.waitForURL(u => !/\/(login|forgot-password|mfa|auth)/.test(new URL(u).pathname), { timeout: 300_000 });
await page.waitForLoadState('networkidle');

const state = await ctx.storageState();
state.sessionStorage = await page.evaluate(() => Object.fromEntries(Object.entries(sessionStorage)));
fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
console.log(`Saved session -> ${STATE_FILE} (landed on ${page.url()})`);
await browser.close();
