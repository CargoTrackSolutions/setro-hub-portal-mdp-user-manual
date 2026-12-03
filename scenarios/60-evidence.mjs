// Chapter: Evidence. READ-ONLY account: the build form is filled and photographed, NEVER generated;
// the packages list is DEMO data (tools/demo-data.mjs); nothing is downloaded or verified.
export default {
  chapter: 'evidence',
  async run({ page, shot, t, go, lang }) {
    const K = k => t(`platform.Platform.evidence.${k}`);
    const settle = async () => { await page.waitForLoadState('networkidle'); await page.waitForTimeout(1000); };
    // the date fields are text fields in the UI's format: EN M/D/YYYY, RO DD.MM.YYYY
    const day = d => { const x = new Date(Date.now() + d * 864e5); const [D, M, Y] = [x.getDate(), x.getMonth() + 1, x.getFullYear()];
      // RO: the datepicker cannot parse DD.MM.YYYY typed in, but takes ISO and shows it as DD.MM.YYYY
      return lang === 'ro' ? `${Y}-${String(M).padStart(2, '0')}-${String(D).padStart(2, '0')}` : `${M}/${D}/${Y}`; };

    await go('/mdp/evidence');
    await page.getByText(K('build.title'), { exact: true }).first().waitFor();
    await page.locator('table tbody tr').first().waitFor();
    await settle();

    // the period: one week, ending yesterday
    for (const [label, d] of [[K('build.from'), -12], [K('build.to'), -8]]) {
      const f = page.locator(`main input[aria-label="${label}"]`).first();
      // read-only text field of a datepicker: set the value and fire the events the datepicker listens to
      await f.evaluate((el, v) => {
        el.removeAttribute('readonly');
        el.value = v;
        for (const t of ['input', 'change', 'blur']) el.dispatchEvent(new Event(t, { bubbles: true }));
      }, day(d));
    }

    // the vehicle and the claim: a button that opens a list; pick the wanted entry (or the first one)
    const pick = async (buttonText, wanted) => {
      await page.locator('main button', { hasText: buttonText }).first().click();
      await page.waitForTimeout(600);
      // the open list (hub-combo): a search field at its top, then the options
      const panel = page.locator('main [role=listbox]').filter({ visible: true }).first();
      const search = panel.locator('input[type=search]');
      if (await search.count()) { await search.fill(wanted); await page.waitForTimeout(500); }
      const want = panel.getByRole('option', { name: wanted }).first();
      if (await want.count()) await want.click();
      else { console.log(`  (${wanted} not in the list: first entry taken)`); await search.fill('').catch(() => {}); await panel.getByRole('option').nth(1).click(); }
      await settle();
    };
    await pick(K('build.vehicleHint'), 'B187DEM');
    await pick(K('build.none'), '2003');
    await page.locator('main textarea').first().fill(lang === 'ro'
      ? 'Contestarea amenzii CNAIR-PV-201077: dovada pozițiilor transmise pentru B187DEM.'
      : 'Contesting fine CNAIR-PV-201077: proof of the positions sent for B187DEM.');
    await page.evaluate(() => document.activeElement?.blur());
    await settle();
    await shot('page', { fullPage: true, highlight: page.getByRole('button', { name: K('build.submit') }).first() });
  },
};
