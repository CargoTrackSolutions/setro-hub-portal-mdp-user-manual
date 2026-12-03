// Self-test of the read-only guard: a POST/PATCH/DELETE to a NON-EXISTENT path must be blocked in the browser.
import { chromium } from 'playwright';
import { launchOptions, openSession, saveSession, blocked } from './config.mjs';

const browser = await chromium.launch(launchOptions());
const { ctx, page } = await openSession(browser);
const results = await page.evaluate(async () => {
  const out = {};
  for (const m of ['POST', 'PATCH', 'DELETE', 'PUT']) {
    try { const r = await fetch('https://test-hub-api.setreportal.ro/api/1.1/__readonly_guard_test__', { method: m }); out[m] = `REACHED SERVER (${r.status})`; }
    catch { out[m] = 'blocked'; }
  }
  return out;
});
console.log(results, `blocked list: ${blocked.length}`);
await saveSession(ctx);
await browser.close();
process.exitCode = Object.values(results).every(v => v === 'blocked') ? 0 : 1;
