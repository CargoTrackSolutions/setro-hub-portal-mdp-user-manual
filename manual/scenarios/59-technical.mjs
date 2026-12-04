// Chapter: Technical accounts. READ-ONLY account: the new-account form is filled and photographed, never created;
// the keys dialog is only opened; the revoke question is photographed, never confirmed.
import crypto from 'node:crypto';

export default {
  chapter: 'technical',
  async run({ page, shot, t, go, lang }) {
    const K = k => t(`mdp.Mdp.technical.${k}`);
    const settle = async () => { await page.waitForLoadState('networkidle'); await page.waitForTimeout(1000); };
    const dialog = page.locator('mat-dialog-container, [role=dialog], dialog[open]').last();
    const closeDialog = async () => {
      await page.keyboard.press('Escape');
      if (await dialog.waitFor({ state: 'detached', timeout: 2000 }).then(() => false, () => true)) {
        await dialog.getByRole('button', { name: new RegExp(`^\\s*(${t('Common.cancel')}|${t('Common.close')})\\s*$`, 'i') }).first().click();
        await dialog.waitFor({ state: 'detached' });
      }
      await settle();
    };
    const tall = async fn => { const vp = page.viewportSize(); await page.setViewportSize({ width: vp.width, height: 1500 }); await settle(); await fn(); await page.setViewportSize(vp); };

    await go('/mdp/technical-accounts');
    await page.locator('table tbody tr').first().waitFor();
    await settle();
    const add = page.getByRole('button', { name: new RegExp(K('add')) }).first();
    await shot('page', { highlight: add });

    // 1) a new technical account, filled in, NOT created (a freshly generated public key: harmless)
    await add.click();
    await dialog.waitFor();
    await settle();
    const { publicKey } = crypto.generateKeyPairSync('ed25519');
    const pem = publicKey.export({ type: 'spki', format: 'pem' }).trim();
    await dialog.getByLabel(K('form.name')).first().fill('ERP sync');
    const role = dialog.locator('select').first();
    if (await role.count()) {
      const labels = await role.locator('option').allInnerTexts();
      const pick = labels.find(l => /user|utilizator/i.test(l)) ?? labels.find(l => l.trim() && !/—|alege|choose/i.test(l));
      if (pick) await role.selectOption({ label: pick.trim() });
    }
    const nets = dialog.getByLabel(K('form.networks')).first();
    if (await nets.count()) await nets.fill('203.0.113.64/28');
    const keyName = dialog.getByLabel(K('key.name')).first();
    if (await keyName.count()) await keyName.fill(lang === 'ro' ? 'cheie-2026' : 'key-2026');
    const pub = dialog.getByLabel(K('key.publicKey')).first();
    if (await pub.count()) await pub.fill(pem);
    await page.evaluate(() => document.activeElement?.blur());
    await tall(() => shot('new', { target: dialog }));
    await closeDialog();

    // 2) the keys of the existing account (opened only)
    await page.getByRole('button', { name: K('keysAction'), exact: true }).first().click();
    await dialog.waitFor();
    await settle();
    await page.evaluate(() => document.activeElement?.blur());
    await tall(() => shot('keys', { target: dialog }));
    await closeDialog();

    // 3) the revoke question, NOT confirmed
    await page.getByRole('button', { name: K('revoke.action'), exact: true }).first().click();
    await dialog.waitFor();
    await settle();
    await page.evaluate(() => document.activeElement?.blur());
    await shot('revoke', { target: dialog });
    await closeDialog();
  },
};
