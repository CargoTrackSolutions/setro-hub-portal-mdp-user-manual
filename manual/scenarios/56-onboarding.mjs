// Chapter: Onboarding & requests. Read-only. The journey is real; the requests list is empty for this account:
// it shows DEMO requests (tools/demo-data.mjs). The quota button is disabled outside limited production: not clicked.
export default {
  chapter: 'onboarding',
  async run({ page, shot, t, go }) {
    const K = k => t(`mdp.Mdp.onboarding.${k}`);
    await go('/mdp/onboarding');
    await page.getByText(K('journey.title')).first().waitFor();
    await page.locator('table tbody tr').first().waitFor();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1200);
    await shot('page', { highlight: page.getByText(K('step.cnairNotified')).first() });
  },
};
