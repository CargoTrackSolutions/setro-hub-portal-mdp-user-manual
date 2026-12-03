// Chapter: Access & API clients. READ-ONLY account: the new-key form is filled and photographed, never created;
// the revoke question is photographed, never confirmed. Blocked attempts are DEMO rows (tools/demo-data.mjs).
export default {
  chapter: 'access',
  async run({ page, shot, t, go }) {
    const K = k => t(`mdp.Mdp.access.${k}`);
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

    await go('/mdp/access');
    await page.getByText(K('title'), { exact: true }).first().waitFor();
    await page.locator('table tbody tr').nth(1).waitFor();
    await settle();

    // 1) the whole page: tunnel, blocked attempts, API keys
    await shot('page', { fullPage: true });

    // (the Certificates dialog is not photographed: on staging it says "No certificate", which would mislead)

    // 3) a new key: name filled in, NOT created
    await page.getByRole('button', { name: new RegExp(K('add')) }).first().click();
    await dialog.waitFor();
    await dialog.locator('input').first().fill('erp-sync');
    await settle();
    await page.evaluate(() => document.activeElement?.blur());
    await shot('new-key', { target: dialog });
    await closeDialog();

    // 4) the revoke question, NOT confirmed
    await page.getByRole('button', { name: K('revoke.action'), exact: true }).first().click();
    await dialog.waitFor();
    await settle();
    await page.evaluate(() => document.activeElement?.blur());
    await shot('revoke', { target: dialog });
    await closeDialog();
  },
};
