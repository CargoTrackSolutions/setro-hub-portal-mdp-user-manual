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

## API guides (spec vs. guide, seen 04.12.2026 on Hub API 1.1.2 / Positions API 1.0.5)

- [ ] Positions guide v1.3 (PDF): its curl example sent `--cert client.pem --key client.key` (mTLS), but spec 1.0.5 says access is
      the API key over HTTPS from a registered IP only. The rebuilt guide leaves the two options out – confirm with the API team.
- [ ] Hub spec (to report): `info.description` still says paths are relative to `/api/{version}` with the example `/api/1.0/vehicles`.
- [ ] Hub spec (to report or document): the inbox description mentions certificates expiring within 30 days (`access:read`) and a
      `commercial:read` permission that is not in the guide's permission list (`finance:read` is). Decide which is right.
- [ ] Hub spec: the access tunnels mention certificate expiry; the guide does not. Add it if mTLS certificates are real.
- [ ] Hub API (to report): `GET /roles` is documented as returning each role's permissions (spec and `authorization.xwiki`),
      but the answer carries only `id`, `name`, `label`, `description`, `scope`, `is_privileged` (seen 04.12.2026 on test).
      Either add the permissions to the answer or fix the description (then fix the guide too). Also needed to tell
      Razvan whether `MDP_FINANCE` / `MDP_USER` have `dashboard:read` (`MDP_ADMIN` has it, per `/me`).
- [ ] Hub API (to report): `control:stop` is a leftover of the platform's permission catalogue: the MDP spec lists it
      among the OAuth scopes ("Stop the transmission (master or per MDP, own pause)…") and `MDP_ADMIN` holds it (per `/me`),
      but no MDP operation requires it. Remove it from the MDP spec and from the MDP roles. The guide already leaves it out.
- [ ] Hub API (to report): push to `push_url` (`GET /partner`) is not described anywhere: the spec's `webhooks` section is
      empty. Needed: payload, HMAC-SHA256 signature header and how to verify it, expected answer, retries, and how an MDP
      gets its url and secret set (today only CargoTrack sets them in the platform admin). Then add a chapter to the Hub guide
      and list `push_url` / `push_secret_set` in the `/partner` row of `operations.xwiki`.
- [ ] Hub API (to confirm): `master_stopped` – are the MDP's positions still accepted during a general stop, and are the
      declarations sent later (the portal text says they wait and go in order; the spec only says "the whole transmission is stopped")?
- [ ] Hub API (to request): handle and announce changes the same way in the Hub and the Positions API – the Positions rule
      (incompatible change = new path version, announced with the date the old one stops, `X-API-Warning` + `Link`, then 426;
      dated `x-changelog`, incompatible changes marked) written into the Hub spec too, and every change announced to us so
      the MDPs and the guides can follow. Reason: 1.1.2 made `POST /clients` fields required under the same `/api/1.1`.
      When agreed, add the rule to the Hub guide (as in the Positions guide §2.1).
