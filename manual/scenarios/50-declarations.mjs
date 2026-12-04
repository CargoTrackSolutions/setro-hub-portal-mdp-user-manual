// Chapter: Declarations. Read-only page: list, an accepted and a rejected declaration.
export default {
  chapter: 'declarations',
  async run({ page, shot, t, go }) {
    const D = k => t(`Declarations.${k}`);
    const dialog = page.locator('mat-dialog-container, [role=dialog], dialog[open]').last();
    const settle = async () => { await page.waitForLoadState('networkidle'); await page.waitForTimeout(1000); };
    const blur = () => page.evaluate(() => document.activeElement?.blur());
    const closeDialog = async () => { await page.keyboard.press('Escape'); await dialog.waitFor({ state: 'detached' }).catch(() => {}); await page.waitForTimeout(300); };
    const select = optionLabel => page.locator('select').filter({ has: page.locator('option', { hasText: optionLabel }) }).first();
    const rows = page.locator('table tbody tr');
    // dialogs are taller than the window: a taller window while they are photographed
    const tall = async fn => { const vp = page.viewportSize(); await page.setViewportSize({ width: vp.width, height: 1600 }); await settle(); await fn(); await page.setViewportSize(vp); };

    // 1) the list (default window: last hour), filters highlighted
    await go('/mdp/declarations');
    await rows.first().waitFor();
    await settle();
    await shot('list', { highlight: page.locator('select').filter({ has: page.locator('option', { hasText: D('window.7d') }) }).locator('xpath=..') });

    // 2) an accepted declaration
    await rows.filter({ hasText: D('status.accepted') }).first().click();
    await dialog.waitFor();
    await tall(async () => { await blur(); await shot('accepted', { target: dialog }); });
    await closeDialog();

    // 3) rejected declarations of the last 7 days, and one of them
    await select(D('window.7d')).selectOption({ label: D('window.7d') });
    await select(D('status.rejected')).selectOption({ label: D('status.rejected') });
    await settle();
    await rows.first().waitFor();
    await shot('rejected-list');
    await rows.first().click();
    await dialog.waitFor();
    await tall(async () => { await blur(); await shot('rejected', { target: dialog }); });
    await closeDialog();
  },
};
