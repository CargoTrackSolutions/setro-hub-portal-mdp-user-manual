// Chapter: Control. READ-ONLY account: "Announce a transmission stop" opens the ticket form, which is photographed and NEVER sent.
export default {
  chapter: 'control',
  async run({ page, shot, t, go, lang }) {
    const K = k => t(`mdp.Mdp.control.${k}`);
    const settle = async () => { await page.waitForLoadState('networkidle'); await page.waitForTimeout(1000); };
    const dialog = page.locator('mat-dialog-container, [role=dialog], dialog[open]').last();

    await go('/mdp/control');
    await page.getByText(K('own.title')).first().waitFor();
    await settle();
    const announce = page.getByRole('button', { name: K('announce.action') }).first();
    await shot('page', { highlight: announce });

    await announce.click();
    await dialog.waitFor({ timeout: 10000 });
    await settle();
    // an example planned stop, filled in and NOT sent
    const selects = dialog.locator('select');
    await selects.nth(0).selectOption({ label: t('mdp.Mdp.tickets.category.TECHNICAL_API') });
    await selects.nth(1).selectOption({ label: t('mdp.Mdp.tickets.priority.HIGH') });
    await dialog.locator('textarea').first().fill(lang === 'ro'
      ? 'Mentenanță planificată a platformei noastre: oprim trimiterea pozițiilor vineri între 22:00 și 02:00 (ora României) și o reluăm automat după aceea. Vehiculele afectate: toate.'
      : 'Planned maintenance of our platform: we stop sending positions on Friday from 22:00 to 02:00 (Romanian time) and resume automatically afterwards. Vehicles affected: all.');
    await settle();
    await page.evaluate(() => document.activeElement?.blur());
    await shot('announce', { target: dialog });
    await page.keyboard.press('Escape');
  },
};
