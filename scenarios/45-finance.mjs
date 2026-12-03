// Chapter: Financial position. Read-only page. The account has no invoices / exposure yet: the page shows
// DEMO invoices and exposure (tools/demo-data.mjs); the MDP's own limits and payment term are the real ones.
export default {
  chapter: 'finance',
  async run({ page, shot, t, go }) {
    const F = k => t(`mdp.Mdp.finance.${k}`);
    await go('/mdp/finance');
    await page.getByText(F('invoiceStatus.PAID')).first().waitFor();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(800);
    await shot('page', { fullPage: true });
  },
};
