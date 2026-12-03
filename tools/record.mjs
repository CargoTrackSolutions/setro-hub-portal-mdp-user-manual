// Recorder WITH the read-only guard: opens Chrome with the saved session and the Playwright Inspector.
// Press "Record" in the Inspector, click through a flow, copy the generated code into a scenario.
// Saving/deleting in the portal will fail (blocked) – that is intended: we only need the screens.
import { chromium } from 'playwright';
import { launchOptions, openSession, saveSession } from './config.mjs';

const browser = await chromium.launch(launchOptions({ headless: false }));
const { ctx, page } = await openSession(browser);
console.log('Read-only guard is ON. Use the Inspector window (Record). Close the browser to finish.');
page.on('load', () => saveSession(ctx).catch(() => {}));
await page.pause();
await saveSession(ctx).catch(() => {});
await browser.close().catch(() => {});
