// Chapter: Contracts. Read-only. The list is empty for this account: it shows DEMO documents (tools/demo-data.mjs).
// Nothing is downloaded or uploaded.
export default {
  chapter: 'contracts',
  async run({ page, shot, t, go }) {
    await go('/mdp/contracts');
    await page.locator('table tbody tr').first().waitFor();
    await page.getByText(t('mdp.Mdp.contracts.status.SENT')).first().waitFor();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    const upload = page.getByRole('button', { name: new RegExp(t('mdp.Mdp.contracts.upload')) }).first();
    await shot('page', { highlight: upload });
  },
};
