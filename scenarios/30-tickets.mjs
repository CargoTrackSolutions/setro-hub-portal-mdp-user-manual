// Chapter: Tickets. READ-ONLY account: the new-ticket form is filled and photographed, never sent;
// replies are not sent and no ticket is marked resolved.
export default {
  chapter: 'tickets',
  async run({ page, shot, t, lang, go }) {
    const K = k => t(`mdp.Mdp.tickets.${k}`);
    const dialog = page.locator('mat-dialog-container, [role=dialog]').last();
    const closeDialog = async () => { await page.keyboard.press('Escape'); await dialog.waitFor({ state: 'detached' }).catch(() => {}); };
    const settle = async () => { await page.waitForLoadState('networkidle'); await page.waitForTimeout(800); };
    const tabBtn = k => page.getByRole('button', { name: new RegExp(`^\\s*${K(`tab.${k}`)}`) }).or(page.getByText(new RegExp(`^\\s*${K(`tab.${k}`)}\\s*\\(`))).first();

    // 1) list, "All" tab
    await go('/mdp/tickets');
    await settle();
    await tabBtn('all').click();
    await page.locator('table tbody tr').first().waitFor();
    await settle();
    await shot('list', { highlight: page.getByRole('button', { name: K('new') }).first() });

    // 2) a resolved ticket: conversation + reply box (nothing sent)
    const resolvedRow = page.locator('table tbody tr', { hasText: K('status.RESOLVED') }).first();
    await (await resolvedRow.count() ? resolvedRow : page.locator('table tbody tr').first()).click();
    await dialog.waitFor();
    // the conversation is taller than the window: a taller window for this shot, so the buttons fit
    const vp = page.viewportSize();
    await page.setViewportSize({ width: vp.width, height: 1500 });
    await settle();
    await shot('thread', { target: dialog });
    await page.setViewportSize(vp);
    await closeDialog();

    // 3) new ticket: empty, then a vehicle-registration ticket filled in (NOT sent)
    await page.getByRole('button', { name: K('new') }).first().click();
    await dialog.waitFor();
    await settle();
    await shot('new-empty', { target: dialog });
    const selects = dialog.locator('select');
    await selects.nth(0).selectOption({ label: K('category.VEHICLE_REGISTRATION') });
    await selects.nth(1).selectOption({ label: K('priority.HIGH') });
    await settle();
    // the vehicle: a select or a search field, depending on the form
    const vehicleSelect = dialog.locator('select').nth(2);
    if (await vehicleSelect.count()) {
      const opts = await vehicleSelect.locator('option').evaluateAll(os => os.map(o => o.value).filter(Boolean));
      if (opts.length) await vehicleSelect.selectOption(opts[0]);
    }
    await dialog.locator('textarea').first().fill(lang === 'ro'
      ? 'Vehiculul este activ în Hub, dar declarațiile lui primesc codul 10400 (OBU necunoscut în registru). Vă rog să verificați înregistrarea OBU-ului în TollRo.'
      : 'The vehicle is active in the Hub, but its declarations get code 10400 (OBU unknown in the registry). Please check the OBU registration in TollRo.');
    await settle();
    await shot('new-filled', { target: dialog });

    // 4) the Fine category asks for the fine's data and document
    await selects.nth(0).selectOption({ label: K('category.FINE') });
    await settle();
    await shot('new-fine', { target: dialog });
    await closeDialog();
  },
};
