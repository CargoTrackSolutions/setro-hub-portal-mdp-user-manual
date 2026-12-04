# SETRo Hub – documentation (EN / RO)

Three documents, each a "book": a folder with `book.json` (cover texts, chapter order, layout, output) and
`xwiki/<en|ro>/<chapter>.xwiki` (XWiki 2.1 syntax, one file per chapter).

| Book | Folder | Output in `dist/` |
|---|---|---|
| SETRo Hub user manual | `manual/` (+ `screenshots/`, `scenarios/`, `i18n/`) | `manual/SETRo_Hub_User_Manual_v<version>_<EN\|RO>.pdf` |
| SETRo Hub API integration guide | `api/hub/` (+ `openapi.json`) | `api/hub/SETRo_Hub_API_Integration_Guide_v<version>_<EN\|RO>.pdf` + `openapi.json` |
| SETRo Positions API integration guide | `api/positions/` (+ `openapi.json`) | `api/positions/SETRo_Positions_API_Integration_Guide_v<version>_<EN\|RO>.pdf` + `openapi.json` |

`shared/` holds the brand (fonts, logos, `print.css` for the PDFs, `brand.css` for XWiki). `Docs/` holds the reference inputs
(branding document, earlier PDF editions of the guides). `tools/` holds the scripts.

## One command

```
npm run build                    # everything: specs → check → 6 PDFs → openapi.json next to the guides
npm run build -- hub ro          # one book (manual | hub | positions), one language
npm run build -- --offline       # use the saved openapi.json instead of fetching it
npm run build -- --strict        # stop if the guide text and the API spec disagree
```

What it does:

1. Fetches the live specification of each API guide (`openapi.url` in `book.json`) into `api/<x>/openapi.json`, byte for byte.
   Offline, or when the host does not answer, the saved copy is used.
2. Checks the guides against the specs: every `##METHOD /path##` must exist, and the permission column of the endpoint
   tables must equal the operation's `x-permissions`. It also lists the spec changelog entries newer than
   `openapi.reviewed`: the API version the guide text was last checked against. After checking the guide, raise `reviewed`.
3. Builds the PDFs (Playwright + Chrome, then `tools/pdfpost.py` with PyMuPDF for headers, footers and bookmarks).
4. Copies each `openapi.json` next to its guide's PDFs.

The manual's screenshots are not retaken by the build (that needs a signed-in browser): run `npm run shoot` first when the UI changed.

## Commands

| Command | What it does |
|---|---|
| `npm run build` | The one command above. |
| `npm run openapi [-- book] [--offline]` | Steps 1–2 only: fetch the specs and check the guides. |
| `npm run pdf [-- book…] [en\|ro]` | Step 3 only, with the saved specs. |
| `npm run preview [-- book] [chapter]` | XWiki look-alike HTML + PNG of chapters into `out/preview/`. |
| `npm run i18n` | Downloads the portal's EN/RO UI texts to `manual/i18n/` and builds `manual/i18n/glossary.csv` (EN↔RO terms). |
| `npm run login` | Opens a browser, you sign in by hand (incl. the code); the session is saved to `auth/state.json`. Repeat when it expires. |
| `npm run recon` | Visits every page reachable from the menu, full-page screenshots in EN and RO + `out/recon/routes.json`. For planning. |
| `npm run record` | Playwright recorder (Inspector → Record) with your session and the read-only guard. |
| `npm run shoot [-- filter]` | Runs `manual/scenarios/*.mjs` in both languages and (re)writes the screenshots. |
| `npm run guard-test` | Proves the read-only guard blocks POST/PUT/PATCH/DELETE. |

## book.json

`id`, `version`, `date`, `chapters` (order of the xwiki files), `layout` (`chapters`: each chapter on a new page;
`continuous`: chapters follow each other), `header` (`numbered` | `title`), `pageNumbers` (`n` | `of`), `tocDepth` (1 | 2),
`images` (manual only), `output`, `openapi` (`url`, `reviewed`, `prefix`: the version prefix the guide may leave out,
`checkAgainst`: the specs whose paths the guide may cite), and per language the cover and page texts.
In those texts `{version}`, `{api}` (spec version), `{host}` (API host) and the language's own keys (e.g. `{dateText}`) are filled in.

## Safety (manual screenshots): read-only + pseudonymised

- The signed-in account (CargoTrack MDP) **must not be changed**. Every request except GET/HEAD/OPTIONS and the
  session refresh is aborted in the browser (`tools/config.mjs`). Scenarios fill forms and photograph them, never save.
- API answers are pseudonymised before the portal shows them (`tools/anon.mjs`): companies → `… DEMO SRL`,
  tax ids, plates (`B1xxDEM`), VIN, OBU no, people, e-mails (`@example.com`), IPs (`203.0.113.x`).
  The real→fake map is `auth/anon-map.json` (real data – local only, never commit). `ANON=0` turns it off (not for the manual).
- Screens the account has no data for (fines, claims, invoices and exposure, the Home to-do list, requests to CargoTrack, contracts, blocked ingestion attempts, evidence packages) get demo records in the browser (`tools/demo-data.mjs`),
  only when the real answer is empty; nothing is sent to the server. `DEMO=0` turns it off.
  Exception: Users gets demo colleagues added after the signed-in account when that account is the only user.

## Workflow per manual chapter

1. `npm run record` → click through the flow once, copy the steps.
2. Create `manual/scenarios/NN-chapter.mjs` (see `01-sign-in.mjs`). Replace fixed texts with `t('i18n.key')` or roles,
   so the same code runs in EN and RO. Call `shot('name', {...})` where an image is needed.
3. `npm run shoot -- chapter` → check the images.
4. Write `manual/xwiki/en/chapter.xwiki` and `manual/xwiki/ro/chapter.xwiki`, with `[[image:chapter-name.en.png]]` / `.ro.png`.
5. In XWiki: paste the page source (Edit → Wiki), attach the PNGs of the chapter's folder to the page.

When the UI changes: `npm run i18n && npm run shoot` regenerates every image with the same names; XWiki attachments are replaced by name.

## Workflow for an API change

1. `npm run openapi` → read the new changelog entries and the check's findings.
2. Update `api/<x>/xwiki/en/*.xwiki` and the same in `ro/`; raise `version`/`date` of the guide and `openapi.reviewed` in `book.json`.
3. `npm run build`.

## Rules for the staging data

- Use demo clients / vehicles that exist only for the manual, with fictitious names and plates.
- Anything personal that must stay on screen: `shot('x', { mask: [locator] })`.
- Scenarios that create data (client, vehicle, ticket) must work when re-run (unique names or clean-up at the end).
