// Chapter: Traceability. Read-only. The vehicle traced is the one of a recent REJECTED declaration
// (opened from Declarations with "Open in Traceability"), so the timeline shows a rejection.
export default {
  chapter: 'traceability',
  async run({ page, shot, t, go }) {
    const T = k => t(`mdp.Mdp.traceability.${k}`);
    const D = k => t(`Declarations.${k}`);
    const settle = async () => { await page.waitForLoadState('networkidle'); await page.waitForTimeout(1200); };
    const dialog = page.locator('mat-dialog-container, [role=dialog], dialog[open]').last();
    const select = label => page.locator('select').filter({ has: page.locator('option', { hasText: label }) }).first();
    // the white card around a heading (the page's sections)
    const card = async (heading, id) => {
      const loc = heading instanceof RegExp ? page.getByText(heading) : page.getByText(heading, { exact: true });
      await loc.first().evaluate((h, id) => {
        let e = h;
        while (e && e !== document.body) {
          const s = getComputedStyle(e);
          if (s.backgroundColor === 'rgb(255, 255, 255)' && e.getBoundingClientRect().width > 600) { e.dataset.shot = id; return; }
          e = e.parentElement;
        }
      }, id);
      return page.locator(`[data-shot="${id}"]`);
    };

    // 1) start: search field, recent searches, vehicles with problems
    await go('/mdp/traceability');
    await settle();
    await shot('start', { highlight: page.getByPlaceholder(T('placeholder')) });

    // 2) a rejected declaration of the last 7 days -> Open in Traceability
    // (straight from Traceability the in-app navigation does not switch the page: via Home)
    await go('/mdp/home');
    await go('/mdp/declarations');
    await page.locator('table tbody tr').first().waitFor();
    await select(D('window.7d')).selectOption({ label: D('window.7d') });
    await select(D('status.rejected')).selectOption({ label: D('status.rejected') });
    await settle();
    // the plates of the first few rejected declarations (the plate is in the dialog's title: "Declaration <apdu> · <plate>")
    const plates = [];
    // the oldest ones first (end of the list): busy vehicles push an old rejection out of the Traceability card
    const total = await page.locator('table tbody tr').count();
    for (let i = total - 1; i >= 0 && i >= total - 12 && plates.length < 8; i--) {
      await page.locator('table tbody tr').nth(i).click();
      await dialog.waitFor();
      await page.waitForTimeout(800);
      const p = ((await dialog.innerText()).match(/\d{6,}\s*·\s*([A-Z0-9-]+)/) ?? [])[1];
      if (p && !plates.includes(p)) plates.push(p);
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'detached' }).catch(() => {});
    }
    if (!plates.length) throw new Error('plate not found in the declaration dialogs');

    // trace them until one shows its rejected declaration in the declarations card, and narrow the timeline to it
    let declCard;
    for (const [k, plate] of plates.entries()) {
      await go('/mdp/home');
      await go('/mdp/traceability');
      await page.getByPlaceholder(T('placeholder')).fill(plate);
      await page.getByRole('button', { name: T('search'), exact: true }).click();
      await page.getByText(T('timeline'), { exact: true }).first().waitFor();
      await settle();
      declCard = await card(T('declarations'), 'declarations');
      const rejectedRow = declCard.locator('tbody tr', { hasText: T('step.declaration_rejected') }).first();
      if (await rejectedRow.count()) { await rejectedRow.click(); await settle(); break; }
      console.log(`  (no rejected row in the declarations card of ${plate}${k + 1 < plates.length ? ', next' : ' - timeline NOT narrowed'})`);
    }

    // 3) the vehicle's header (details, tolling counters)
    await page.evaluate(() => scrollTo(0, 0));
    await shot('vehicle');

    // 4) the timeline, narrowed to the declaration
    await shot('timeline', { target: await card(new RegExp(`^\\s*${T('timeline')}(\\s+\\S+)?\\s*$`), 'timeline'), maxHeight: 1100 });

    // 5) all the vehicle's declarations
    await shot('declarations', { target: declCard, maxHeight: 800 });
  },
};
