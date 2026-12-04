// Chapter: Change password. READ-ONLY account: the form is filled with made-up passwords and photographed,
// NEVER submitted (the password of the account must not change).
export default {
  chapter: 'password',
  async run({ page, shot, t, go, lang }) {
    const settle = async () => { await page.waitForLoadState('networkidle'); await page.waitForTimeout(1000); };
    await go('/mdp/home');
    await settle();

    // the link in the menu, under "Signed in as"
    const link = page.getByRole('link', { name: t('Auth.change.title') }).or(page.getByRole('button', { name: t('Auth.change.title') })).first();
    await shot('menu', { target: link.locator('xpath=ancestor::*[.//text()[contains(., "@")]][1]'), highlight: link });
    await link.click();
    await settle();
    if (lang === 'en') console.log('  URL after click:', page.url(), '| dialogs:', await page.locator('mat-dialog-container, [role=dialog]').count());

    const box = page.locator('mat-dialog-container, [role=dialog]').last()
      .or(page.locator('form').filter({ has: page.locator('input[type=password]') }).locator('xpath=ancestor::*[contains(@class,"card") or self::mat-card][1]'))
      .first();
    if (lang === 'en') console.log('  FORM TEXT:\n' + await box.innerText());

    // made-up values; the confirmation deliberately differs so the check is shown
    const pw = page.locator('input[type=password]');
    await pw.nth(0).fill('Exemplu-vechi-2026');
    await pw.nth(1).fill('Exemplu-nou-Parola-2027');
    await pw.nth(2).fill('Exemplu-nou-Parola-2O27');
    await pw.nth(2).blur();
    await settle();
    await shot('form', { target: box });
  },
};
