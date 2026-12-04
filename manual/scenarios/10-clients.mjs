// Chapter: Clients. READ-ONLY account: forms are filled and photographed, never saved (Escape closes them;
// the read-only guard would block a save anyway).
export default {
  chapter: 'clients',
  async run({ page, shot, t, go }) {
    const T = k => t(`mdp.Mdp.clients.${k}`);
    const dialog = page.locator('mat-dialog-container, [role=dialog]').last();
    const closeDialog = async () => { await page.keyboard.press('Escape'); await dialog.waitFor({ state: 'detached' }).catch(() => {}); };

    // 1) list
    await go('/mdp/clients');
    const rows = page.locator('table tbody tr, mat-row, [role=row]:has([role=cell]), [role=row]:has(td)');
    await rows.first().waitFor();
    await shot('list', { area: 'window', highlight: page.getByRole('button', { name: T('add') }).or(page.getByRole('link', { name: T('add') })) });

    // pick a client with a few vehicles and no errors (columns: name, country, tax id, entity code, vehicles, with errors, status)
    const pick = await rows.evaluateAll(trs => {
      for (const [i, tr] of trs.entries()) {
        const c = [...tr.querySelectorAll('td, [role=cell]')].map(x => x.innerText.trim());
        if (+c[4] >= 3 && +c[4] <= 10 && c[5] === '0') return { i, name: c[0] };
      }
      return { i: 0, name: trs[0].querySelector('td,[role=cell]').innerText.trim() };
    });

    // 2) filter by that client's name
    const filter = page.getByPlaceholder(/./).first();
    await filter.fill(pick.name);
    await page.waitForTimeout(800);
    await shot('filter', { highlight: filter });
    await filter.fill('');
    await page.waitForTimeout(500);

    // 3) "Add client" form, filled with example values from the portal's own hints – NOT saved
    await page.getByRole('button', { name: T('add') }).or(page.getByRole('link', { name: T('add') })).first().click();
    await dialog.waitFor();
    await shot('add-form-empty', { target: dialog });
    await dialog.getByLabel(T('form.name')).fill('EXEMPLU TRANSPORT DEMO SRL');
    await dialog.getByLabel(new RegExp(T('form.taxId').replace(/[()]/g, '.'))).fill('RO18273641');
    await dialog.getByLabel(T('form.phone')).fill('+40721234567').catch(() => {});
    // required since build PFQCGDLS
    for (const [k, v] of [['form.email', 'office@exemplu-transport.ro'], ['form.city', 'Brașov'], ['form.county', 'Brașov'], ['form.address', 'Str. Exemplu nr. 10']])
      await dialog.getByLabel(new RegExp(`^${T(k).replace(/[/()]/g, '.')}`)).first().fill(v).catch(e => console.log(`  (${k} not filled: ${e.message.split('\n')[0]})`));
    await page.evaluate(() => document.activeElement?.blur());
    await shot('add-form', { target: dialog });
    await closeDialog();

    // 4) client details
    await rows.nth(pick.i).locator('a').first().click();
    await page.waitForURL(/\/mdp\/clients\/[0-9a-f-]{36}/);
    await page.getByText(T('details'), { exact: true }).first().waitFor();
    await page.getByText(T('vehiclesTitle'), { exact: true }).first().waitFor();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(500);
    await shot('details', { fullPage: true });

    // 5) edit form (opened, not saved)
    await page.getByRole('button', { name: new RegExp(`^${t('mdp.Mdp.clients.edit')}$`, 'i') }).first().click();
    await dialog.waitFor();
    await shot('edit-form', { target: dialog });
    await closeDialog();

    // the Delete button is disabled while the client has vehicles -> show it highlighted here
    const del = page.getByRole('button', { name: new RegExp(`^${T('delete.action')}$`, 'i') }).first();
    await page.mouse.move(0, 0);   // no hover / focus ring on the buttons
    await page.locator('body').click({ position: { x: 700, y: 60 } });
    await shot('delete-disabled', { highlight: del });

    // 6) delete dialog (opened, NOT confirmed) – on a client without vehicles
    await go('/mdp/clients');
    await rows.first().waitFor();
    const empty = await rows.evaluateAll(trs => trs.findIndex(tr => [...tr.querySelectorAll('td, [role=cell]')][4]?.innerText.trim() === '0'));
    await rows.nth(Math.max(empty, 0)).locator('a').first().click();
    await page.waitForURL(/\/mdp\/clients\/[0-9a-f-]{36}/);
    await page.getByText(T('details'), { exact: true }).first().waitFor();
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: new RegExp(`^${T('delete.action')}$`, 'i') }).first().click();
    await dialog.waitFor();
    await shot('delete-dialog', { target: dialog });
    await closeDialog();
  },
};
