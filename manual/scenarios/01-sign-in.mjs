// Chapter: Signing in. Runs without a saved session.
// Selectors use t('<i18n key>') or roles, never fixed English text, so the same code works for EN and RO.
export default {
  chapter: 'sign-in',
  auth: false,
  async run({ page, shot, go }) {
    const card = () => page.locator('form').locator('xpath=ancestor::*[contains(@class,"card") or self::mat-card][1]').or(page.locator('form')).first();

    await go('login');
    await shot('form', { target: card() });

    await go('forgot-password');
    await shot('forgot-password', { target: card() });
  },
};
