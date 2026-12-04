// Chapter: Home. Read-only. The to-do list is empty for this account: it shows DEMO items (tools/demo-data.mjs)
// that match the demo fines and claims; the data flow, the MDP card and the SLA are real (pseudonymised).
export default {
  chapter: 'home',
  async run({ page, shot, t, go }) {
    await go('/mdp/home');
    await page.getByText(t('mdp.Mdp.home.sla.title')).first().waitFor();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1200);
    await shot('page');
  },
};
