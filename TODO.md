# TODO

- [ ] Portal (to report): on build PFQCGDLS, `GET /api/1.1/clients` answers 500 Internal Server Error, so the Clients page shows
      "Clients could not be loaded." (seen 03.12.2026 ~16:45–17:10). When fixed, re-run `npm run shoot -- clients` and `-- vehicles`
      (the Clients shots and the last Vehicles shots are still from build FY3JDHAO).

- [ ] Portal (to report to the developers): in Declarations, "Open in Traceability" goes to `/mdp/traceability?q=<plate>`,
      but the Traceability page ignores `q`: the search field stays empty and no vehicle is traced (seen 03.12.2026, build FY3JDHAO).
      When fixed, mention the button in both `traceability.xwiki` files (and re-check the Declarations chapter).
- [ ] Portal i18n (to report): in Romanian, (1) the Home flow cards show the units in English ("POSITIONS", "DECLARATIONS");
      (2) My flow → Validation rules: the Meaning, the effect detail and How to fix columns are in English (they come from the API);
      (3) My flow counters use the English thousands separator ("236,440") while amounts use the Romanian one ("9.622,44 RON").
      Seen 03.12.2026, build FY3JDHAO. When fixed, re-shoot `home` and `flow`.
- [ ] Portal i18n (to report): Romanian mixes the informal "tu" (most pages) with the formal "dumneavoastră"
      (Technical accounts form and messages: "Alegeți", "Lipiți", "Dați"; Control: "Etapa dvs."; Evidence: "Alegeți"). Seen 03.12.2026, build FY3JDHAO.
- [ ] Portal i18n (to report): Romanian Users message "fiecare MDP trebuie să păstreze cel puțin un MDP Admin activ" uses "MDP Admin",
      while the role is called "Admin MDP" everywhere else.
- [ ] Portal i18n (to report): Evidence → Linked claim shows the claim kind untranslated ("CLM-2003 · FINE") in both languages.
