// Chapter: Users. READ-ONLY account: the invite form is filled and photographed, NEVER sent; the role change and
// the reset-access questions are photographed, NEVER confirmed. The colleagues in the list are DEMO users
// (tools/demo-data.mjs); the first row is the signed-in account itself.
export default {
  chapter: 'users',
  async run({ page, shot, t, go, lang }) {
    const K = k => t(`Users.${k}`);
    const settle = async () => { await page.waitForLoadState('networkidle'); await page.waitForTimeout(1000); };
    const dialog = page.locator('mat-dialog-container, [role=dialog], dialog[open]').last();
    // Escape, or the Cancel / Close button (never the confirming one)
    const closeDialog = async () => {
      await page.keyboard.press('Escape');
      if (await dialog.waitFor({ state: 'detached', timeout: 2000 }).then(() => false, () => true)) {
        await dialog.getByRole('button', { name: new RegExp(`^\\s*(${t('Common.cancel')}|${t('Common.close')})\\s*$`, 'i') }).first().click();
        await dialog.waitFor({ state: 'detached' });
      }
      await settle();
    };
    const row = name => page.locator('table tbody tr', { hasText: name }).first();
    const reason = lang === 'ro' ? 'Preia facturile și exporturile financiare de la 1 ianuarie.' : 'Takes over the invoices and the financial exports from 1 January.';

    await go('/mdp/users');
    await page.getByText(K('list.title'), { exact: true }).first().waitFor();
    await row('Ana Ionescu').waitFor();
    await settle();

    // 1) the whole page
    const invite = page.getByRole('button', { name: K('inviteUser') }).first();
    await shot('page', { fullPage: true, highlight: invite });

    // 2) invite: filled, NOT sent
    await invite.click();
    await dialog.waitFor();
    await dialog.getByLabel(K('invite.fullName')).fill('Andrei Georgescu');
    await dialog.getByLabel(K('invite.email')).fill('andrei.georgescu@example.com');
    await dialog.locator('mat-select').first().click();
    await page.getByRole('option', { name: t('Roles.MDP_FINANCE') }).first().click();
    await settle();
    await page.evaluate(() => document.activeElement?.blur());
    await shot('invite', { target: dialog });
    await closeDialog();

    // 3) role change: Elena Marin -> MDP Finance; the confirmation is photographed, NOT confirmed
    await row('Elena Marin').locator('mat-select').click();
    await page.getByRole('option', { name: t('Roles.MDP_FINANCE') }).first().click();
    await dialog.waitFor();
    const ta = dialog.locator('textarea, input[type=text]').first();
    if (await ta.count()) await ta.fill(reason);
    await settle();
    await page.evaluate(() => document.activeElement?.blur());
    await shot('role', { target: dialog });
    await closeDialog();

    // 4) reset access: the question, NOT confirmed
    await row('Mihai Popescu').getByRole('button', { name: K('actions.resetAccess') }).click();
    await dialog.waitFor();
    await settle();
    await page.evaluate(() => document.activeElement?.blur());
    await shot('reset-access', { target: dialog });
    await closeDialog();
  },
};
