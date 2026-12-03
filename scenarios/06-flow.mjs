// Chapter: My flow. Read-only page: the five steps, why positions were rejected, the validation rules.
export default {
  chapter: 'flow',
  async run({ page, shot, t, go }) {
    const settle = async () => { await page.waitForLoadState('networkidle'); await page.waitForTimeout(1200); };
    // the white card around a heading
    const card = async (heading, id) => {
      await page.getByText(heading, { exact: true }).first().evaluate((h, id) => {
        let e = h;
        while (e && e !== document.body) {
          if (getComputedStyle(e).backgroundColor === 'rgb(255, 255, 255)' && e.getBoundingClientRect().width > 600) { e.dataset.shot = id; return; }
          e = e.parentElement;
        }
      }, id);
      return page.locator(`[data-shot="${id}"]`);
    };
    await go('/mdp/flow');
    await page.locator('table tbody tr').first().waitFor();
    await settle();

    // 1) the steps; Validation is selected: why positions were rejected
    await shot('page');

    // 2) Ingestion selected: what was refused at the entry
    await page.getByRole('button').filter({ hasText: /^\s*1\./ }).first().click();
    await settle();
    await shot('ingestion');

    // 3) the validation rules (shown under Validation)
    await page.getByRole('button').filter({ hasText: /^\s*2\./ }).first().click();
    await settle();
    await page.getByText(t('Flow.rules.title'), { exact: true }).first().waitFor({ timeout: 10000 });
    const rules = await card(t('Flow.rules.title'), 'rules');
    await shot('rules', { target: rules, maxHeight: 1400 });
  },
};
