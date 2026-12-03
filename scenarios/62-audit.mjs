// Chapter: Log (the MDP's audit log). READ-ONLY: only filters are used (GET). Real entries, pseudonymised
// (tools/anon.mjs also handles the audit `changes`).
export default {
  chapter: 'audit',
  async run({ page, shot, t, go, lang }) {
    const K = k => t(`mdp.Mdp.audit.${k}`);
    const settle = async () => { await page.waitForLoadState('networkidle'); await page.waitForTimeout(1200); };

    await go('/mdp/audit');
    await page.locator('table tbody tr').nth(5).waitFor();
    await settle();

    // what is behind "+N" in the Detail column? (logged, for the text)
    if (lang === 'en') {
      const more = page.locator('main td').filter({ hasText: /\+\d+\s*$/ }).first();
      console.log('  +N cell HTML:', (await more.innerHTML()).slice(-600));
    }

    // 1) the page, top part
    await shot('page', { maxHeight: 1250 });

    // 2) filtered to Client records
    await page.locator('main mat-select').nth(1).click();
    await page.getByRole('option', { name: K('entity.sales_partner_clients'), exact: true }).click();
    await settle();
    await page.mouse.move(5, 5);
    await shot('filter', { maxHeight: 900, highlight: page.locator('main mat-select').nth(1) });
  },
};
