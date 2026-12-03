// Chapter: Fines & claims. The account has no fines: the page shows DEMO records (tools/demo-data.mjs),
// injected in the browser only. READ-ONLY: no evidence is uploaded, the contest is filled in but NOT sent.
export default {
  chapter: 'fines',
  async run({ page, shot, t, lang, go }) {
    const K = k => t(`mdp.Mdp.fines.${k}`);
    const dialog = page.locator('mat-dialog-container, [role=dialog], dialog[open]').last();
    const settle = async () => { await page.waitForLoadState('networkidle'); await page.waitForTimeout(800); };
    const blur = () => page.evaluate(() => document.activeElement?.blur());   // no focus ring on the first link
    const closeDialog = async () => { await page.keyboard.press('Escape'); await dialog.waitFor({ state: 'detached' }).catch(() => {}); await page.waitForTimeout(300); };

    // 1) the page: counters, fines received, claims by stage
    await go('/mdp/fines');
    await page.getByText('FN-1005').first().waitFor();
    await settle();
    await shot('page', { fullPage: true });

    // 2) a claim in the Evidence stage, attributed to the MDP: evidence list, add evidence, contest
    await page.getByText('CLM-2003').last().click();
    await dialog.waitFor();
    await settle();
    await blur();
    await shot('claim', { target: dialog });

    // 3) contest: the reason is written, NOT sent
    await dialog.getByRole('button', { name: K('claim.contest') }).first().click();
    await settle();
    const reason = dialog.locator('textarea').first();
    await reason.fill(lang === 'ro'
      ? 'Vehiculul avea OBU activ la ora amenzii; jurnalul OBU și pozițiile arată trecerea pe A1. Cauza nu este la noi.'
      : 'The vehicle had an active OBU at the time of the fine; the OBU log and the positions show the A1 passage. The cause is not on our side.');
    await settle();
    await shot('contest', { target: dialog });
    await closeDialog();

    // 4) a closed claim with a reimbursement
    await page.getByText('CLM-2001').last().click();
    await dialog.waitFor();
    await settle();
    await blur();
    await shot('claim-closed', { target: dialog });
    await closeDialog();
  },
};
