# TODO

- [ ] Portal (to report to the developers): in Declarations, "Open in Traceability" goes to `/mdp/traceability?q=<plate>`,
      but the Traceability page ignores `q`: the search field stays empty and no vehicle is traced (seen 03.12.2026, build FY3JDHAO; still so on build PFQCGDLS).
      When fixed, mention the button in both `traceability.xwiki` files (and re-check the Declarations chapter).
- [ ] Portal i18n (to report): in Romanian, (1) the Home flow cards show the units in English ("POSITIONS", "DECLARATIONS");
      (2) My flow → Validation rules: the Meaning, the effect detail and How to fix columns are in English (they come from the API);
      (3) My flow counters use the English thousands separator ("236,440") while amounts use the Romanian one ("9.622,44 RON").
      Seen 03.12.2026, build FY3JDHAO; all three still there on build PFQCGDLS. When fixed, re-shoot `home` and `flow`.
- [ ] Portal i18n (to report): Romanian mixes the informal "tu" (most pages) with the formal "dumneavoastră"
      (Technical accounts form and messages: "Alegeți", "Lipiți", "Dați"; Control: "Etapa dvs."; Evidence: "Alegeți"; My flow → rejected positions: "Vedeți regula mai jos").
      Seen 03.12.2026, build FY3JDHAO; still there on build PFQCGDLS (Technical accounts, Evidence, My flow checked).
- [ ] Portal i18n (to report): Romanian Users message "fiecare MDP trebuie să păstreze cel puțin un MDP Admin activ" uses "MDP Admin",
      while the role is called "Admin MDP" everywhere else. Still so on build PFQCGDLS.
- [ ] Portal i18n (to report): Evidence → Linked claim shows the claim kind untranslated ("CLM-2003 · FINE") in both languages. Still there on build PFQCGDLS.
