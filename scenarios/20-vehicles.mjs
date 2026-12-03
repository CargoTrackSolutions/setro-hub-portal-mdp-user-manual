// Chapter: Vehicles. READ-ONLY account: forms and dialogs are opened, filled and photographed, never sent.
export default {
  chapter: 'vehicles',
  async run({ page, shot, t, go }) {
    const V = k => t(`mdp.Mdp.vehicles.${k}`);
    const C = k => t(`mdp.Mdp.clients.${k}`);
    const label = s => new RegExp('^\\s*' + s.replace(/\s*\*.*$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const dialog = page.locator('mat-dialog-container, [role=dialog]').last();
    const closeDialog = async () => { await page.keyboard.press('Escape'); await dialog.waitFor({ state: 'detached' }).catch(() => {}); };
    const rows = page.locator('table tbody tr');
    const settle = async () => { await page.waitForLoadState('networkidle'); await page.waitForTimeout(800); };

    // 1) the whole fleet, sorted by status (active vehicles first)
    await go('/mdp/vehicles');
    await rows.first().waitFor();
    await page.getByRole('columnheader', { name: label(V('col.vehicleStatus')) }).click();
    await settle();
    await shot('list');

    // pick an active Romanian vehicle that sent positions recently (columns: plate, client, country, ..., last position)
    const pick = await rows.evaluateAll(trs => {
      const cells = tr => [...tr.querySelectorAll('td')].map(td => td.innerText.trim());
      const i = trs.findIndex(tr => { const c = cells(tr); return c[2] === 'RO' && c[8] && c[8] !== '—'; });
      const j = i >= 0 ? i : 0;
      return { i: j, plate: cells(trs[j])[0] };
    });

    // 2) filter by plate
    const filter = page.getByPlaceholder(/./).first();
    await filter.fill(pick.plate);
    await settle();
    await shot('filter', { highlight: filter });

    // 3) the vehicle page: tolls and route (the default tab)
    await rows.first().locator('a').first().click();
    await page.waitForURL(/\/mdp\/vehicles\/[0-9a-f-]{36}/);
    await page.getByText(t('mdp.Mdp.route.title'), { exact: true }).first().waitFor();
    await settle();
    await page.waitForTimeout(1500);   // map tiles
    await shot('page', { fullPage: true });

    const tab = k => page.getByRole('tab', { name: label(V(`page.tabs.${k}`)) }).or(page.getByRole('link', { name: label(V(`page.tabs.${k}`)) })).first();

    // 4) details
    await tab('details').click();
    await page.getByText(V('page.registration'), { exact: true }).first().waitFor();
    await settle();
    await shot('details');

    // 5) edit (not sent)
    await tab('edit').click();
    await page.getByText(V('editTab.locked'), { exact: false }).first().waitFor();
    await settle();
    await shot('edit');

    // 6) documents
    await tab('documentsShort').click();
    await settle();
    await shot('documents');

    // 7) suspend dialog (opened, NOT confirmed)
    await page.getByRole('button', { name: new RegExp(`^${V('hub.SUSPENDED.action')}$`) }).first().click();
    await dialog.waitFor();
    await shot('suspend-dialog', { target: dialog });
    await closeDialog();

    // 8) add vehicle – from a client's page; filled with example values, NOT sent
    await go('/mdp/clients');
    await rows.first().waitFor();
    const withVehicles = await rows.evaluateAll(trs => trs.findIndex(tr => +([...tr.querySelectorAll('td')][3]?.innerText ?? 0) >= 3));
    await rows.nth(Math.max(withVehicles, 0)).locator('a').first().click();
    await page.waitForURL(/\/mdp\/clients\/[0-9a-f-]{36}/);
    await page.getByText(C('vehiclesTitle'), { exact: true }).first().waitFor();
    await settle();
    const add = page.getByRole('button', { name: C('addVehicle') }).or(page.getByRole('link', { name: C('addVehicle') })).first();
    await shot('client-add-button', { highlight: add });
    await add.click();
    await dialog.waitFor();
    await settle();
    await shot('add-form-empty', { target: dialog });
    // fields by their form names; the selects in order: country, toll category, emission standard
    await dialog.locator('input[name$=".plate"]').fill('B 999 DEM');
    await dialog.locator('input[name$=".vin"]').fill('WDBDEM00000000999');
    await dialog.locator('input[name$=".obu_no"]').fill('004800000999');
    const selects = dialog.locator('mat-select');
    await selects.nth(1).click();
    await page.getByRole('option').filter({ hasText: /^\s*III/ }).first().click();
    await selects.nth(2).click();
    await page.getByRole('option').filter({ hasText: /EURO_?6/ }).first().click();
    await dialog.locator('input[type=checkbox]').check();
    await settle();
    await shot('add-form', { target: dialog });
    await closeDialog();
  },
};
