# Current handoff — Juristic Platform

Updated: 2026-11-17 (Asia/Bangkok)

## Live Condo one room layout and rates — requested 2026-11-17

Applied the user-authorized database change. User delegated the size distribution choice:
- 26/01–26/50: 50 rooms ×35sqm.
- 26/51–26/75: 25 rooms ×50sqm.
- 26/76–26/89: 14 rooms ×70sqm.

Renumbered the original80 rooms in floor/number order while retaining their IDs, floors, occupancy,
meter baselines and linked records. Added9 vacant rooms on the existing topfloor5 with zero initial
baselines, without creating tenants. This floor allocation is provisional because user specified
room numbers and sizes only; it was disclosed before applying. Occupied67/vacant22, total89.
Only generated tenant labels exactly matching `ผู้พักอาศัยห้อง <oldnumber>` followed the renumber;
personal names and tenant relationships are preserved. Old205 is now26/21 (ID21), area35sqm.

Added electric7/unit and common60/sqm rates effective2026-11-01; water18/unit and older rate
versions remain. Live DB had no bills/payments/receipts, and the existing2 meter readings were
preserved byte-for-byte.91 audit entries record80room edits,9newrooms and2newrates.

Implementation: `db/condo-one-data.js` and `db/configure-condo-one.js`. CLI defaults to read-only
inspection; `--apply` backs up then changes data atomically and verifies protected history. It is
idempotent and refuses ambiguous layouts/rate conflicts. Backup is private and Git-ignored at
`db/backups/condo-one-before-2026-11-17T17-01-37.676Z.json` (mode0600; directory0700).
The seed remains the historical automated-test fixture; apply the configuration explicitly when
provisioning this condo. Do not use db:reset on the live database.

Validation:3 isolated integration tests passed: exact mapping/distribution and preservedhistory,
a newNovember35sqm/10water/70electric bill totals2770, repeat application has no effect, and
insertfailure rolls back all changes. Fresh live connection verified counts/rates/history. Login
and5 read-only app pages confirmed new numbers, names and rates; no live financial records were
created. Mapping CSV and verification summary: `output/condo-one-data-2026-11-17/`.
Visible operator search/example labels now use the26/xx format. Separate historical resident
prototype, document exports and test fixtures have not been rewritten.

## Condo one palette and UI refinement — 2026-11-17

User supplied the sage/plum/rose/coral/peach palette and requested more polished UX/UI, distinctive
buttons, and condo branding. This supersedes the prior request to preserve blue desktop colors.
Operator app pages, mobile shell, login, receipts, and `/mobile-preview/` now use the new palette.
`public/css/brand-ui.css` contains final shared visual styles after the responsive stylesheets.
The original architectural C/1 logo is at `public/images/condo-one-logo.svg`, with matching favicon.
Login uses the pre-existing user-supplied panorama; illustrations are labeled and prior photo
credits preserved. The three existing SVG illustrations were recolored without changing geometry.
The separate resident prototype and documentation mockups were outside this operator UI change.

Buttons now have primary/secondary/outline hierarchy, focus/hover/disabled states and line icons.
The desktop dashboard leads with billed/paid/outstanding totals; all values still use the same
backend data. Login includes the password reveal on desktop as well as mobile. Sidebar and mobile
menu retain role filtering, focus handling and no-JavaScript fallback. No backend, auth, financial
calculation or live records were changed by this task. Pre-existing working-tree edits retained.

Validation: all 16 isolated browser scenarios passed, including the full mobile bill/payment/receipt
flow and audit assertions. Independent viewport QA covered 56 page/size combinations at
320/390/760/1440px without overflow, missing assets or JavaScript errors. Two small-text contrast
findings were corrected; 9 targeted renders (including receipt print media) passed with zero
contrast warnings. Preview login and size switching also passed. Screenshots and QA reports are
saved in `output/condo-one-theme-2026-11-17/`. Local app remains available at port 3000.

## Complete mobile operator UI — 2026-11-17

User requested all mobile screens from login through technician information and totals, retaining
as much of the desktop blue palette as possible. Added scoped `mobile-shell.css`, `mobile-pages.css`
and `mobile-workspace.css`; existing desktop layout/colors and backend functionality remain.
All existing admin/staff screens have mobile navigation, readable cards/forms and role-aware menus.
Technician entry stays manual and required per save; recorded water/electric names and dates remain
visible. Dashboard prioritizes billing totals on mobile and offers exact monthly usage lists.
Receipts show formatted amounts, payment date, and a history link; print styles remain unaffected.
Mobile navigation uses inert/focus handling and a no-JavaScript fallback. Initial `pageshow` no longer
closes a menu opened while the page finishes loading; only restored bfcache pages reset the drawer.

`/mobile-preview/` embeds the real app at selectable 320/390/430px; it requires normal login and its
save actions affect actual application records. Development/test CSP no longer upgrades local HTTP
iframe redirects to HTTPS; production keeps the original upgrade directive and other protections.
Screenshots in `output/mobile-ui-2026-11-17/` use disposable test data, not public records.

Verification: 16/16 isolated Chrome scenarios passed, including 320/390px routes, permissions,
technician validation, dashboard/desktop parity, and the full mobile meter→bill→payment→receipt
workflow. Audit assertions/public-data checksum guards passed. Unit tests passed 5/5 under bundled
Node 24. Visual review captured 17 screens with zero page JS errors; secondary-page synthetic
fixtures covered 68 renders at 320/390/760/1280 without horizontal overflow. Device Safari/hardware
was not tested. Changes remain uncommitted. Prior availability-recovery edits were preserved.

The pre-existing local server was restarted with bundled Node 24 to apply the CSP change. The app
is served at http://127.0.0.1:3000; the current retained exec session is 14237.

## Database resume and availability recovery — 2026-11-13

The local server had stopped. On restart, the configured Supabase shared pooler rejected the
connection with `Tenant or user not found`; the project endpoint initially failed DNS. The user
confirmed the project had been paused and resumed it. Its HTTPS endpoint recovered first, then
the configured database pooler recovered after a short wait. The Host/User request was cancelled;
no connection settings or passwords needed changing. No meter/billing data was modified.

The outage exposed a crash: express-session reported an asynchronous save error after the login
response began, and error middleware attempted a second render. The handler now forwards errors
after headers are sent, idle pool errors are logged safely, and login persists its CSRF session
before rendering. Presentation locals and both health routes are available before session loading;
session-store errors become a safe 503 page with a retry link. Authentication and CSRF protections
remain enabled. The server now survives repeated failed requests and returns a truthful 503
during an outage. After database health recovered, login still failed because connect-pg-simple
caches its session-table initialization promise, including rejection. Restarting the server cleared
that cache. **Current status: `/healthz` and `/login` both return 200**, and the in-app browser shows
the working login form. The configured database connection was retained.

Four focused availability regression tests passed under Node 24, using a fake session store and
mocked database queries only. They cover late-response errors, login failure/recovery and CSRF,
stale-cookie session lookup failure, and health checks independent of sessions. Scoped lint,
formatting and diff checks passed. The live database suite was not run during the outage.
The detached server is PID 66547, with logs at `/private/tmp/juristic-platform-local.log`.
Screenshot: `docs/_work/availability-recovery-2026-11-13/login.jpg`.

## Current login panorama — 2026-10-17

The user replaced the previous portrait photo with the supplied landscape `5.jpg`. It is copied
unchanged to `public/images/login-residence-panorama.jpg` (1280×640). The login image now uses
its native 2:1 frame with centered cover positioning, removing the earlier portrait side gutters.
The figure's top spacing is 24px, with the story vertically centered beside the existing form.
Alt text, image dimensions and source credits were updated. Browser checks confirmed the correct
image loaded without horizontal overflow; the current screenshot is
`docs/_work/login-panorama-preview-2026-10-17/login.jpg`. This supersedes the portrait choice below.

## Login building photo replacement — 2026-10-17

The user supplied `1.jpg` and requested it replace the left-side login photograph. The original
1400×2099 image was copied unchanged to `public/images/login-residence.jpg`; the login template
now uses it with updated alt text and dimensions. Its existing 4:3 frame uses `object-fit: contain`
and a pale blue background to show the entire portrait building without increasing the panel's
height. Credits distinguish the user-supplied login image from the existing Unsplash dashboard
photo. The latter remains in use on the dashboard. Live browser checks confirmed the new image
loaded at its expected dimensions with no horizontal overflow. Formatting/diff checks passed.
Screenshot: `docs/_work/login-photo-preview-2026-10-17/login.jpg`. No server restart was needed.

## Required manually entered meter technician — 2026-10-16

The user explicitly chose manual technician-name entry for every save rather than account-name
autofill. Each editable room now has a required ชื่อช่างผู้จดมิเตอร์ field with a ช่างประจำอาคาร
label. It starts blank on each fresh page/successful save; failed validation retains the entered
name. HTML, API and service paths require a trimmed 2–100-character name. Saved names and Bangkok
timestamps appear separately beneath water/electric readings. The authenticated user ID remains
the independent audit actor; a client-supplied account ID is not trusted.

Migration `004-meter-technician-name.sql` adds a nullable name snapshot without updating existing
readings. It was applied to the live demo in a transaction, preserving its two meter rows and
all pre-existing values (checked by count/checksum excluding the new nullable field). Legacy
records show ไม่ได้ระบุชื่อช่าง (ข้อมูลเดิม). Name changes with unchanged numbers create audited
reading edits; identical names and numbers remain idempotent. The static example uses an
explicitly fictional technician name; no sample records were inserted.

The server was restarted (health HTTP 200). Full Node 24 unit/integration verification passed
**53/53**, with no skipped tests and all public-data checksum guards passing. Live browser checks
confirmed required/whitespace-name gating and blank fields after reload, without submitting a
meter save. Desktop/mobile layouts showed no overflow. E2E sources were updated for required
names but were not run during this change. Screenshots are in
`docs/_work/meter-technician-preview-2026-10-16/`; work remains uncommitted.

## Meter entry reference implementation — 2026-10-16

The user requested the attached meter-entry design and explicitly clarified that its example
values must remain illustrative, with no insertion into the live backend. `/readings` now uses
floor-grouped room cards on desktop and mobile, a default pending filter, room search, previous
readings on gray backgrounds, current water/electric inputs, live units and per-room Save buttons.
The mobile progress strip remains above the bottom navigation. A separate, clearly labelled static
example shows rooms 205–207 and the reference values (water 1,250 → 1,260; electricity
5,280 → 5,350); this example has no submission controls. Actual room counts and editors still use
database values. No sample readings, bills, payments or other application records were inserted.

The page also exposes the active tenant and the existing backend reading lock in its UI. Approved
rooms have disabled inputs; validation/lock responses stay on the room card with entered values and
search context retained. Blank form inputs are rejected instead of being coerced to zero. Saving
keeps the completed room visible; the existing API/service/schema and role restrictions remain.
The component guide's unrelated financial actions and unsupported replacement checkbox were not
added to this page. Screenshots are in `docs/_work/meter-page-preview-2026-10-16/`.

The local server was restarted to load the route changes (health HTTP 200). Visual checks at
1668px and 390px found no horizontal overflow. Live unit calculations, below-previous validation,
Save gating and empty search were checked without saving on the live demo. The full Node 24
unit/integration suite passed **48/48** (including five new reading-page cases), with no failures
or skipped tests and public checksums unchanged. Formatting, targeted lint and diff checks passed.
Changes remain in the working tree.

## Selected future resident LINE menu prototype — 2026-10-16

The user requested working web prototypes for all six resident menu destinations and asked to
record this design as the one to use. The buildless prototype lives in `public/resident-preview/`
and is available at `/resident-preview/` through the existing static server. It preserves the
approved emerald/pastel/emoji menu design and the mockup brand ศุภาลัย เรสซิเดนซ์. It does not
change the operator UI or its configured residence name. See the prototype's `README.md` and
`design-decision.json` for the selected design and future scope. Sample room 205 data is isolated
in `data.js`; no real resident data or database calls are used. Contact examples and announcement
read state stay in browser-local prototype storage. LINE/LIFF identity, per-room authorization,
resident APIs, and actual delivery remain future implementation. The semester emphasis remains
the completed internal office workflow.

## Current reference blue design — 2026-10-16

The user requested a return to the two attached blue reference images. The current palette is
blue/white/light gray, superseding the sage palette below. Reference colors were extracted after
converting the uploaded image's embedded Display ICC profile to sRGB: primary/sidebar `#1B4FA0`,
active menu `#446FB1`, workspace `#F5F6F8`, water `#78AEC2` / `#0A6B90`, electricity
`#C2A373` / `#8F5900`, paid `#127A3A`, pending `#9A5B00`, overdue `#A4231A`, common `#6B4FBB`.
The dashboard now has a compact white header, no large introductory banner, ten cards with colored
left borders and the reference chart arrangement. Dark readable Thai typography is retained.
The visible dashboard heading is now ภาพรวม; the existing login smoke assertion was updated to
reflect this requested design.

Fourteen original colored Twemoji v14.0.2 SVGs are self-hosted under `public/emoji/`; the graphics
license and attribution are included. Navigation and meter/chart accents use decorative images
with empty alt/aria-hidden so accessible link names stay unchanged. The existing three custom SVG
illustrations and favicon are blue again. A supporting white/blue apartment photo by Ciro Rizzo
(Unsplash License) appears below dashboard shortcuts and on login, clearly labelled as illustrative.
Credits are publicly available at `/image-credits.html`. No external font/image requests occur at
runtime. Rooms, amounts and progress still come from real data, and the residence remains named
สุขธารา เรสซิเดนซ์. No unimplemented replacement/void/LINE controls were added from the component guide.

Mobile readings now use rounded filter chips, water/electric emoji accents, a compact header and
a progress strip above bottom navigation, preserving all forms, validation and permission rules.
Lint and diff checks passed; all eight isolated Chrome scenarios passed after the final adjustments.
Public application data was unchanged. Visual checks at 1668px (reference width) and 390px showed
no horizontal overflow or broken images. Screenshots are in
`docs/_work/reference-blue-preview-2026-10-16/`; the local app remains running. Changes are saved
in the working tree and have not been committed/pushed as part of this visual request.

## Previous sage color palette — 2026-10-16

The user replaced the blue palette with sage **#B6C7AA**, cream **#F6E6CB**, sand **#E7D4B5**,
taupe **#A0937D** and earth **#6B6254**. The shared CSS, three original SVG illustrations,
favicon, charts and dashboard stripe pattern now use the warm palette. Main actions use a darker
olive derivative so light text remains readable; active sage sidebar items use dark text. Typography was subsequently darkened at the user’s request: headings use near-black
`#24271F`, body text `#2F3027`, supporting copy `#494438`, with stronger heading, number and label
weights. Desktop and mobile views were checked visually without page overflow. Inputs and keyboard focus use darker outlines,
with cream focus rings in the sidebar. Screen palette changes preserve neutral receipt printing.
Layout, data, menus and permissions are unchanged. Lint and diff checks passed; all eight isolated
Chrome scenarios passed, preserving public application data. New screenshots are in
`docs/_work/sage-ui-preview-2026-10-16/`. These palette choices supersede the earlier blue design.

## Formal visual refinement — 2026-10-16 (earlier palette)

The earlier design used navy, light blue, white and gray across the shared shell, dashboard,
reports, readings, login and all secondary pages. Thai text now uses a self-hosted variable
Noto Sans Thai font, distributed unchanged with its OFL license in `public/fonts/`. Three original
local SVG illustrations (residence, reports and meters) live in `public/images/`. Decorative images
have empty alt text; charts keep their accessible descriptions. No external font/image requests
are needed. Tables, status badges, headings, empty states and supporting copy have been clarified;
bill states are displayed in Thai and amounts use grouped decimal formatting. Existing actions
and permission rules remain in place. The room list now exposes its existing backend pagination.

Reports distinguishes its one available report from three pending reports. Users/settings remain
read-only, and tenant/announcement copy explicitly states that external LINE sending is pending.
The mobile drawer now moves focus into the menu, contains keyboard focus and restores focus on
Escape. Supporting text has darker contrast and the layout was visually checked at desktop and
390px mobile widths without page overflow.

Validation after this refinement: lint passed, the seven dashboard/navigation integration cases
passed, and all eight isolated Chrome scenarios passed, including billing/payment/receipt and
Staff restrictions. Public application data remained unchanged during both test workflows.
Screenshots are in `docs/_work/formal-ui-preview-2026-10-16/`; the local preview is running at
`http://127.0.0.1:3000/reports`. The changes remain saved in the working tree.

## Latest UI update — 2026-10-16

The current local implementation is branded **สุขธารา เรสซิเดนซ์**. The desktop layout follows the
provided dashboard reference (blue sidebar, month controls, ten KPI cards, two usage charts, bill
status and shortcuts). Shared navigation now follows the engineering specification's ten Admin
menus; Staff retain only readings, rooms and the reduced dashboard. Mobile readings use room
cards, previous/current water and electricity fields, completeness/vacancy filters, search, progress
and three-item bottom navigation. All values come from PostgreSQL; no screenshot/demo amounts
were inserted into the dashboard.

New `/payments` and `/payments/history` pages expose the existing cash-payment flow and receipt
history. History is filtered by Bangkok payment month, independent of the bill period. `/users`
is a read-only account list with no password hashes. `/reports` links to the existing arrears report
and clearly marks three unimplemented reports as pending. Remaining CRUD, bill revert/payment
void, meter replacement and real LINE delivery remain outstanding as described below.

Dashboard monetary cards count approved Unpaid/Paid bills, excluding Draft/Voided; paid amounts
follow bill period and accumulated arrears stop at the selected period. Twelve-month charts use
saved meter consumption, including empty months. `/api/dashboard/charts` now returns the real
usage series; the legacy summary API is unchanged. Default periods use Asia/Bangkok. Migration
`003-residence-name.sql` safely renames legacy UtilityHub settings, preserves customized names and
has been applied to the demo via `db:upgrade` without resetting data.

Validation on Node 24: full unit/integration run **42 passed**, followed by the expanded dashboard
suite **7 passed** (adds payment-history boundary coverage). Chrome's isolated full browser run
**8 passed**, including desktop navigation, month changes, mobile cards and validation, room 205
billing/payment/receipt, Staff restrictions and audit records. Public application checksums remained
unchanged during both test workflows. Lint passed. Screenshots from the live local app are in
`docs/_work/ui-preview-2026-10-16/`. The local server is running at
`http://127.0.0.1:3000/dashboard`. This UI update is saved in the working tree; it has not been
committed or pushed as part of the redesign request.

## Read this first

This section supersedes the 2026-09-20 MySQL-era implementation handoff preserved below. The
application is now configured for **Supabase PostgreSQL** through the Session Pooler. Do not follow
the old instructions to start MySQL or create MySQL databases. The current setup and operator flow
are in [`README.md`](../../README.md); browser-test setup is in
[`test/e2e/README.md`](../../test/e2e/README.md), and database integration setup is in
[`test/integration/README.md`](../../test/integration/README.md).

The PostgreSQL migration, UI flow, integration coverage, and browser tests are committed in
`910184f` (`feat: migrate billing workflow to Supabase PostgreSQL`). Staff access restrictions and
transactional audit logging are committed in `50019e2` (`feat: enforce staff access and transactional
audit history`). The audit upgrade has been applied to the live demo without resetting any data.
The untracked `tmp/` directory
and unrelated SVG/PNG files are user-owned and were excluded from the commits; do not remove or
reset them during cleanup. Database credentials remain in ignored local `.env`/`.env.test` files.

## What has been implemented and verified

- PostgreSQL schema/seed/reset and PostgreSQL-backed sessions replace the earlier MySQL setup.
  `db/connection.js` configures TLS for remote databases. The default Supabase `sslmode=require`
  encrypts traffic but does **not** verify the server certificate; the README documents the optional
  CA/`verify-full` configuration.
- The usable operator path is Dashboard → Meter Readings → Monthly Bills → Receipt. A user can save
  room readings, generate a Draft bill, approve it, confirm cash payment, and view/print its receipt.
- Room 205 demo arithmetic: water 1,250 → 1,260 costs 180.00; electricity 5,280 → 5,350 costs
  560.00; common area 30 × 35 costs 1,050.00; total **1,790.00 baht**.
- Playwright has four default read-only browser smoke tests plus the database-mutating room 205
  and staff meter scenarios. **All six passed in Chrome on 2026-10-10** using the
  `npm run test:e2e:isolated` command. This covers readings, bill, approval, payment, receipt,
  print action, duplicate-payment rejection (409), and paid-dashboard count. The scenario ran in a
  temporary test schema, which was removed afterwards; public demo data was preserved. The runner
  also verified four reading-create audit rows, one approval audit, and one payment audit.
- There are **35 database integration tests** covering schema/reset, login/session regeneration,
  CSRF, logout, billing/payment/receipt staff restrictions, readings and transaction rollback,
  generation/approval and concurrency, decimal amounts, payments/receipts, link-code consumption,
  daily jobs, upgrades, the staff route matrix, nonfinancial dashboard queries, audit snapshots,
  concurrent auditing, append-only guards, and audit-failure rollback. Tests use their own schema
  with an exclusive `search_path`, reset only
  that schema, and compare public application-table counts/checksums before and after each suite.
- Billing amounts and totals now use PostgreSQL decimal arithmetic, generation counts only new
  drafts, and concurrent generation does not duplicate bills/items. Invalid calendar months and
  multibyte/non-string CSRF tokens are rejected. Staff cannot access bill generation, approval,
  cash-payment routes, or receipts.
- A single staff allowlist now drives protected routes and navigation. Staff land on readings,
  can inspect rooms and save meters, and receive only room counts and reading progress from the
  dashboard. Financial charts, reports/CSV, tenants, settings, announcements, notification drain,
  and room mutations return 403. The reduced dashboard queries only rooms and meters; an
  integration test verifies it still works with the financial tables renamed.
- Reading creates/edits, approval, cash payment/receipt persistence, LINE binding, and announcement
  creation insert audit snapshots in the business transaction on the same connection. Tests
  deliberately reject audit inserts and verify that every associated business mutation rolls back.
  Concurrent approval/payment/link consumption each produce one successful event and audit row.
  Identical reading saves preserve the row without creating an edit audit. Database triggers
  reject ordinary audit UPDATE, DELETE, and TRUNCATE; database owners can still change the schema.
- PostgreSQL audit adaptation: user actions require `actor_user_id`, while tenant LINE webhooks
  have `actor_source=line_webhook` and a null user ID, constrained to `TENANT_LINE_LINK`. This is
  an explicit adaptation of the historical MySQL spec's non-null user actor because webhook
  senders have no application login. One-time codes and credentials are not included in snapshots.
  `ANNOUNCEMENT_SEND` currently audits creation with `delivery_status=not_dispatched`; it does not
  certify external delivery. Other audit action types will be wired as their CRUD/correction flows
  are implemented; there is no global audit-browser UI.
- Daily reminders follow the specification: two days before due, then overdue days 1/8/15,
  excluding Paid bills and bills with voided payments. A per-bill/tenant/type/Bangkok-day unique
  index prevents duplicates during retries and concurrent jobs. `npm run db:upgrade` adds the
  required columns/index without resetting existing data; it was tested and applied to the demo.
- The new Supabase project was initialized on 2026-10-10 after confirming that its public schema
  was empty. Schema creation and demo seeding ran in one transaction. The final live check found
  80 rooms, 67 tenants, two seeded readings, zero bills/payments/receipts/notifications, and zero
  remaining temporary test schemas. The later audit upgrade preserved the counts/checksums of
  every existing application table and created an empty audit table with its immutable trigger.

## Checks run on 2026-10-10

- `npm run lint` — passed.
- `npm test` with `TEST_DATABASE_URL` — **36 passed** (35 PostgreSQL integration tests and the
  existing CSRF unit test), with no skips. Test scripts now use file globs compatible with Node 24.
- `npm run test:e2e:isolated` — **all six Chrome tests passed**, including the full room 205 path,
  staff meter entry, forbidden-route checks, and verification of resulting audit records.
- `npm run rehearse` — passed, producing the 1,790.00 baht room 205 result.
- `git diff --check` — passed.
- The initial database check failed with a pooler `tenant/user ... not found` error. The user then
  created a new Supabase project and updated the local `.env` `DATABASE_URL`. The new Session
  Pooler connection **passed**, and the client connection is encrypted. Do not print `.env` or
  credentials.
- The app is running at `http://127.0.0.1:3000`; `/healthz` returned HTTP 200 with `status: ok`, and
  the collaborative preview is open at `/login`.
- Four default Chrome browser smoke tests also passed against the public demo earlier in the
  session. The later full browser run used an isolated schema. Public application counts and
  checksums were unchanged after the integration and full-browser suites.
- `npm run db:upgrade` — reminder and audit upgrades passed against the demo database; no reset
  was performed. Pre/post row counts and checksums of existing application tables matched.
- An ignored `.env.test` was created with `TEST_DATABASE_URL` for the isolated test commands.
- App and browser validation used Node 24.21.0 through `npm exec --yes --package=node@24 -- ...`.
  The machine's default Node is 26.8.1, outside the repository's declared Node 24 range. The
  running dev server was started with `npm exec --yes --package=node@24 -- npm run dev`.

## Recommended next session

1. Supabase connectivity, demo initialization, database integration tests, full browser validation,
   reminder/audit upgrades, staff access restrictions for implemented routes, and transactional
   audit logging are complete and committed.
   If the local app has stopped, use Node 24 to start it with `npm run dev` (or the `npm exec`
   command above); confirm `/healthz` and login at `http://127.0.0.1:3000/login`.
2. Run `npm test` and `npm run test:e2e:isolated` on Node 24 for isolated database and full-browser
   checks. The local `.env.test` is configured. There is no need to reset the public demo for these
   commands. Do not run `npm run db:reset` against data that must be kept.
3. **Next implementation milestone: bill revert and payment void flows**, including required
   reasons, state-transition restrictions, and audit rows in their transactions. Then continue
   full-spec hardening: remaining room/tenant/user/rate CRUD, meter replacement and staff submission
   for review, receipt print counts, real LINE sending, announcement fan-out, and pagination.
   New staff capabilities must be explicitly added to `lib/permissions.js`; new audited mutations
   must call `lib/audit.js` inside their business transaction. Add integration cases alongside
   those changes. The current notification drain still marks messages sent without calling LINE;
   a successful test run does not verify external delivery. No further Supabase setup is needed
   from the user for the next implementation milestone.

## Historical handoff (2026-09-20; superseded where inconsistent)

# Handoff — Juristic Platform documentation run

Updated: 2026-09-20

## Application implementation handoff

The application implementation is in the repository root, alongside the documentation. The
implementation was committed as separate milestone commits:

| Commit    | Milestone                                                            |
| --------- | -------------------------------------------------------------------- |
| `97a8c82` | M0 walking skeleton, authentication, sessions, CSRF, dashboard shell |
| `3ee185e` | M1 rooms, tenants, settings, rates, demo seed                        |
| `5e58d9c` | M2 meter readings and previous-reading validation                    |
| `d7e18ae` | M3 draft bill generation and bill items                              |
| `95a5c9f` | M4 cash payment and receipt persistence                              |
| `68d4ae8` | M4 bill approval and receipt view                                    |
| `36f9d93` | M5 LINE link codes, signed webhook, notification queue               |
| `ab0a4fd` | M6 announcements and daily reminder job                              |
| `68ca6a1` | M7 dashboard summary, arrears report, CSV export                     |
| `46e26c5` | M8 rehearsal command and final verification setup                    |
| `308b707` | M6 announcements template fix                                        |

### Current application tree

- `server.js` — Express middleware order, sessions, route mounting, health check.
- `db/schema.sql`, `db/seed.sql`, `db/reset.js` — MySQL schema and demo data.
- `routes/` — auth, dashboard, rooms, tenants, settings, readings, bills, payments, LINE,
  notifications, announcements, reports, and internal job endpoints.
- `services/` — records, billing, payments, linking, jobs, and reports.
- `views/pages/` — server-rendered Thai pages.
- `test/rehearsal.js` — deterministic room 205 arithmetic check.

### Verification already run

These commands pass in the current environment:

```text
npm run lint
npm test
npm run rehearse
```

The rehearsal prints the expected room 205 result: water `180.00`, electricity `560.00`, common
area `1,050.00`, total `1,790.00`.

### Important limitations

MySQL 8.4 was not available locally, so `db/schema.sql`, `db/seed.sql`, session persistence, and
database integration tests have not been executed against a real server. The real LINE Messaging
API has not been exercised with channel credentials. The collaborative browser preview was
available, but the local Node process did not remain alive long enough for a browser smoke test.

Several routes are intentionally thin milestone implementations and still need hardening against
the full engineering specification: complete CRUD and role matrix coverage, audit logging, bill
revert/void flows, receipt print-count handling, real LINE sends, announcement recipient fan-out,
pagination, and full integration/E2E coverage.

### Recommended next session sequence

1. Start MySQL 8.4 and create `juristic` and `juristic_test` databases.
2. Copy `.env.example` to `.env`, set `DATABASE_URL`, `SESSION_SECRET`, `SEED_ADMIN_PASSWORD`,
   `JOB_TOKEN`, and LINE credentials.
3. Run `npm ci`, then `npm run db:reset` and inspect the seeded counts: 80 rooms, 67 tenants, 54
   LINE-linked tenants, and rates 18/8/35.
4. Add integration tests under `test/integration/` for schema reset, login, CSRF, reading save,
   bill generation/approval, duplicate payment, link-code consumption, and daily-job idempotency.
5. Start the app with `npm run dev` and use the T3 collaborative preview (`preview_status`,
   `preview_open`, `preview_navigate`, `preview_snapshot`) for login and the room 205 demo path.
6. Implement the remaining spec gaps above, keeping one commit per milestone or focused step.

## Status

The 4-role workflow (`wf_c8a91bd5-8e3`, 46 agents) finished. All five documents exist in `docs/`
and pass integrity checks (no `{{` placeholders, balanced `<section>` tags, every Mermaid block
renders to SVG with zero syntax errors, no horizontal overflow at 1440px):

| File                             | Owner              | Size                                                                             |
| -------------------------------- | ------------------ | -------------------------------------------------------------------------------- |
| `docs/index.html`                | Team               | documentation home                                                               |
| `docs/01-product-decisions.html` | Lead of Product    | 47 decisions, scope, roles, glossary, demo seed                                  |
| `docs/02-engineering-spec.html`  | Principal Engineer | FR-01…49, ERD + MySQL DDL, API, billing engine, LINE, folder structure, plan     |
| `docs/03-ui-design.html`         | Senior Designer    | foundations, user flows, 77 device-frame mockups, LINE chat mockups              |
| `docs/04-test-plan.html`         | Senior QA          | strategy, ~278 test cases, 7 E2E scenarios, Playwright code, traceability matrix |

Inputs: `docs/PRD.md` (the PRD verbatim), `docs/_shared/template.html` (shared HTML head/CSS/TOC/Mermaid).

### Follow-up fix pass (done 2026-09-07)

The workflow's completeness critic left 5 medium + 3 low gaps. Three Opus fixers closed them,
partitioned by file so they never edited the same file. Afterwards the orchestrator corrected the
test-plan coverage card (P1 145, API 174), aligned the design doc's list page size with the spec's
50-row convention, and moved the mobile `@container` block to the end of `tokens.css` (and its
inlined copy) so mobile overrides win the cascade. Details of the fixer scope:

- `02-engineering-spec.html`: add `GET /payments/history` and `POST /rooms/:id/activate` to the API
  catalogue (+ ROOM_ACTIVATE audit action, view, milestone tasks); write the helmet CSP directives and
  font-source decision; fix Render env-var deploy step; map `tokens.css` → `public/css/app.css`; add a
  new **Operations Runbook** section (`#runbook`, h3 ids `runbook-deploy`, `runbook-webhook`,
  `runbook-line-token`, `runbook-lost-admin`, `runbook-regexp`, `runbook-backup`, `runbook-demo-day`,
  `runbook-daily-job`).
- `03-ui-design.html` (+ creates `docs/_shared/tokens.css`): Settings manual-job route →
  `POST /settings/run-daily-job`; ship tokens.css with the `@container` cascade fix; draw the A5
  LINE link-code slip; Settings test-mode field drawn empty (NULL state); link "runbook"/"User Manual"
  mentions to the new anchors.
- `01-product-decisions.html`, `04-test-plan.html`, `index.html`: new **Operating Procedures**
  section in 01 (`#operating-procedures`); CSP smoke test + tests for the two new endpoints in 04;
  index cards updated.

If those edits are missing, the pre-fix snapshot of all five docs is at
`/private/tmp/claude-501/-Users-peach-Documents-popo-juristic-platform/a8e6b2a2-384a-47c4-9b05-d49ed1b7d937/scratchpad/serve/`
(session-scoped; may be gone) — the docs in `docs/` are the source of truth either way.

## Where the work lives

- Workflow script: `docs/_work/workflow/juristic-platform-docs.js` (v1 before the test-reuse patch:
  `juristic-platform-docs.v1.js`)
- Run id: `wf_c8a91bd5-8e3`; journal (every agent's return value): `docs/_work/workflow/journal.jsonl`
- Intermediate outputs: `docs/_work/parts/`
  - `decisions.json` — PM decision log (binding for all later agents)
  - `adr.md` — Architecture Decision Record (binding technical names/stack)
  - `arch-lean.md`, `arch-robust.md` — architecture proposals (the Codex Sol proposal and review did
    not produce output; both fell back to the two Opus proposals / two Opus review lenses)
  - `eng/*.html`, `design/*.html`, `design/tokens.css`, `test/*.html` — section fragments before assembly

## Viewing the docs

Open `docs/index.html` in a browser. Mermaid loads from jsDelivr, so diagrams need internet.
For a local server: `cd docs && python3 -m http.server 8765` then http://127.0.0.1:8765/

## Verification checklist

- No `{{` placeholders in any `docs/*.html`
- `<section` count equals `</section>` count per file
- In a browser console: `document.querySelectorAll('pre.mermaid svg').length === document.querySelectorAll('pre.mermaid').length`
- Demo numbers consistent everywhere: room 205, 30 sqm, water 10 u × 18 = 180, elec 70 u × 8 = 560,
  common 30 × 35 = 1,050, total 1,790 THB, due 5 Sep 2026, paid 3 Sep 2026, receipt REC-202609-000852

## Resident LINE menu design refresh — 2026-11-18

Redesigned the local `/resident-preview/` prototype around the Condo one sage/plum/rose/peach palette and original C/1 logo. `showcase.html` presents all6 destinations in a clickable mobile frame; internal navigation preserves `embed=1`. Bills, payment history, receipts/print, room info, announcements/read state and office contact remain browser-local. Demo data now uses26/01,35sqm,rates18/7/60 per month and November2770total; historical demo receipts total8170. No actual DB, LINE, authentication or payment processing changed.

## LINE resident integration preparation — 2026-11-18

User asked to connect the six menus to LINE, then confirmed no OA exists and requested account creation. Official `manager.line.biz` signup/login opened in IAB; waiting for the user to scan the LINE QR and authenticate. No OA has been created, no terms accepted, no LINE token obtained, no site deployed, no rich menu activated, and no external messages sent yet.

Added `/resident/` with real LIFF login and six responsive views, `/api/resident/config`, token-verifying session creation and scoped data. Secrets stay server-side, ID token goes only to official verification endpoint, sessions rotate and expire, and current active tenant/room status is checked on each data load. `/resident-preview/` remains a separate demo. Missing configuration explicitly shows unavailable, with no demo fallback. Office phone is user-provided 081-234-5678.

Added migration006 `bills.tenant_id` and explicit owner filtering; new generated bills capture the current eligible tenant and existing drafts preserve ownership. Applied only migration006 to configured application DB after tests, verified existing bill fields unchanged; no backfill or tenant-link reset. Legacy bills with NULL owner stay hidden from resident API until verified assignment. Seeded synthetic LINE IDs also remain untouched and must not be silently replaced. Floor-targeted announcements remain hidden because current schema lacks target-floor data.

Hardened signed webhook and single-use codes. Added setup/preflight script and Thai guide at `docs/LINE-SETUP.md`. Still missing PUBLIC_BASE_URL, LIFF_ID, LINE_LOGIN_CHANNEL_ID, LINE_CHANNEL_SECRET and optional Messaging API access token. No broadcasting/push sending implemented. Configured presence is not proof of actual LINE connection.

Verification: 10 focused auth/webhook unit tests; 4 resident PostgreSQL/HTTP ownership tests; 11 focused existing/new billing/linking/audit PostgreSQL tests passed in isolated schemas, leaving public data unchanged. JS syntax and targeted ESLint passed. Frontend VM smoke covered disabled setup, LIFF redirects, nested errors, empty views, null numbers and escaping. Real mobile LINE end-to-end verification remains dependent on OA, LIFF and public HTTPS setup.

Contact displays office name and phone081-234-5678 supplied by the user in this turn, with tel:0812345678. No call was placed. A staff role labels the contact because no personal name was provided; location/hours remain pending. Prototype consent/data labels stay visible; receipts explicitly remain examples. Old working-tree changes retained.

## LINE account rename and developer registration — 2026-11-18

User authenticated successfully into LINE OA Manager. The accessible existing OA was สุขธารา, basic ID `@477czyia`, administrator role, free plan. At the user's explicit request, changed and published only the account name to `Condo one`; LINE confirmed the new name and a 7-day name-change lock. No new OA was created. Existing unrelated unpublished profile content was not published.

User explicitly approved enabling Messaging API. Clicking Enable opened the first-time LINE Developers registration dialog, requiring developer name, email and acceptance of the LINE Developers Agreement. Entered only the requested brand name `Condo one`. Email remains empty and Agree has not been clicked; awaiting the user's email entry and agreement confirmation in IAB tab8. Messaging API remains disabled, no channel credentials obtained, no deployment/rich menu activation/messages. Profile tab10 shows the saved new name. Root owns browser interactions; setup agent completed a read-only prerequisite/asset audit.

### Subsequent LINE setup progress — 2026-11-18

The user completed developer registration after reopening the form (earlier reports of completion had left the email blank). Created provider `Condo one`, ID `2005823419`. The user explicitly confirmed acceptance of the Messaging API Terms and continuation. Provider privacy/terms URLs were optional and left blank; root confirmed the final account/provider pairing. Messaging API is now **Enabled** for OA `@477czyia`, channel ID `2012681498`. The channel secret was read from the official page and stored in the Git-ignored local `.env` with mode0600, without printing its value. Preflight confirms secret configured. No access token issued, no webhook URL saved, no messages sent.

Prepared an unsaved LINE Login creation form in IAB tab13 under the same provider: channel name `Condo one`, Thai resident-services description, service region and owner country Thailand, Web app, developer email already prefilled by LINE. No new channel has been created or agreement checkbox selected. Asked the user to approve creating LINE Login and accepting the agreement/privacy notice. Also asked whether to prepare Render hosting or use an existing public URL. Existing project docs name Render as the intended host but contain placeholder URLs and stale MySQL details; current runtime is Node24/Express/Postgres and no deployment manifest or real public URL was found. Do not follow old MySQL/reset instructions.

Current IAB: tab12 is the enabled Messaging API page (contains a secret; sanitize AX/screenshot output), tab13 is the prepared LINE Login form, tab10/11 are profile pages. Tab8 was removed after an interrupted turn. Remaining PUBLIC_BASE_URL, LIFF_ID and LINE_LOGIN_CHANNEL_ID are missing. Real mobile verification and rich-menu activation are still pending. Proof images: `/private/tmp/condo-one-messaging-api-enabled.png` (cropped before secret) and `/private/tmp/condo-one-line-login-prepared.png`.

### LINE Login created and Render preparation — 2026-11-18

The user explicitly approved creating LINE Login under provider Condo one, accepting the Developers Agreement/privacy notice with the registered email, and requested preparation for Render. Created LINE Login channel `2012682310` under provider `2005823419`, Web app, Thailand. It remains **Developing**. Linked OA `@477czyia/Condo one`; the saved selector confirms the association. Stored only the public login channel ID in local Git-ignored `.env`; no login channel secret is needed by the current server ID-token verifier. Proof: `/private/tmp/condo-one-line-login-created.png`.

Added `render.yaml` and Thai `docs/RENDER-DEPLOY.md` for a Node24 free test web service, automatic deployment off, health check `/healthz`, existing Postgres database, server-side environment secrets. No service/database was created, no secrets uploaded, and no repository push occurred. Free Render is for testing, with idle sleep/cold starts; the public HTTPS URL is still unknown. IAB tab14 is `https://dashboard.render.com/login-next`; an asynchronous request asks the user to log into Render. Tab13 is now the created LINE Login channel (not an unsaved form), tab12 is still the secret-bearing Messaging API page. Preserve these tabs for the next turn.

Fixed the login limiter so failed HTTP200 login responses count and successful HTTP302 responses do not. Operator authorization now rechecks the active database user and current role on each protected request, removes disabled/deleted users from sessions, and fails closed on database outage. Twelve focused login/authorization/availability tests and targeted ESLint passed; no application database writes or schema changes were required. Resident sessions remain separately scoped.

Pending: public deployment, `PUBLIC_BASE_URL`, LIFF creation and `LIFF_ID`, webhook configuration/verification, resident-account linking and real mobile end-to-end verification, then rich-menu activation. Login channel publication is also pending. No Messaging API access token issued and no outbound LINE messages sent. Existing synthetic tenant LINE IDs and legacy NULL bill owners remain unchanged. Do not claim the menu is connected until these steps are verified.

Prepared a separate source-only upload candidate at `output/render-deploy-20261118/source` and `output/render-deploy-20261118/Condo-one-Render-source.tar.gz` (121 files, about 1.68 MB compressed). Includes the current auth fixes, safe `.env.example`, Render/LINE guides and setup script. Import/include/static-reference checks and archive hash verification passed; manifest and verification report sit beside the archive. No actual credentials, `.git`, node_modules, demo pages, database dumps or presentation outputs included. No Git mutations/push performed. Do not deploy by pushing the existing dirty working tree or assuming a normal branch omits tracked output artifacts; use the prepared source snapshot in a separate deployment branch/repository when authorized.

### Render live and LIFF registered — 2026-11-18 (ongoing)

User logged into Render (Winothai's workspace), then explicitly approved publishing the reviewed 121-file snapshot to PUBLIC `greentea01x/utility-hub`, branch `codex/condo-one-render`, creating a Free ($0/month) Singapore Render service, transferring local DATABASE_URL and LINE_CHANNEL_SECRET to server-side Render Environment, and generating SESSION_SECRET. The isolated publication repo is `output/render-deploy-20261118/publication-repo`; initial root commit `f1e56c14a69944553b52915d1a6f438aaddbc482` was pushed non-force and verified. Main remained `fe641a12452151a04f6dfad224b75c1170276a10`. No PR created. GitHub connector is read-only on this public repo; local gh/SSH account greentea01x has push permission.

Created service `srv-dbung55g1s2s73cdaesg`, Free, Singapore, Node24, npm ci/npm start, /healthz, Auto-Deploy Off. First deploy `dep-dbung65g1s2s73cdagvg` became Live; actual origin **https://condo-one.onrender.com**. Read-only HTTPS smoke passed health/login/resident/static/CSP/cookie flags; resident config was correctly disabled before LIFF values. No staff login or data writes. Render proof `/private/tmp/condo-one-render-live.png`.

Created LIFF `Condo one Resident`, ID **2012682310-QWFAHNid**, Full, scope openid only, add-friend option Off, endpoint https://condo-one.onrender.com/resident/. LINE Login still Developing. LIFF URL https://liff.line.me/2012682310-QWFAHNid . Proof `/private/tmp/condo-one-liff-created.png`. Added PUBLIC_BASE_URL and LIFF_ID to local .env (0600), local preflight now passes required configuration. These two values were also submitted using Save only in Render; require final saved-state confirmation and next deploy before runtime activation. Messaging API webhook URL was saved in OA Manager as https://condo-one.onrender.com/line/webhook; still need Verify and Use webhook in Developers Console.

Deployment build audit exposed four production dependency warnings. Architecture agent minimally updated only root package-lock.json: body-parser2.4.0, ip-address10.7.6, qs6.17.1, zod4.6.7. Production audit now0; 26 focused tests including compressed-parser crash regression passed without DB changes. Root reviewed diff and instructed setup agent to sync only lockfile into isolated publication repo, commit/push non-force, update snapshot metadata. Await its new SHA then redeploy with saved LIFF env. Do not claim patched version is live yet.

Browser: IAB tab16 (`renderFreshTab`) is actual service Environment page; tab15 (`renderAccountTab`) preserves an obsolete unsaved creation form and must never be submitted (would duplicate service). Tab14 is old login. Tab13 (`lineDevTab`) navigating from provider to Messaging channel2012681498; tab12 (`lineSetupTab`) OA Messaging API with saved webhook and visible channel secret. Sanitize AX and avoid secret-bearing screenshots. Auto-review initially rejected Add from .env (possible unauthorized secret upload) and later reload of unsaved form. Used safe individual fields after explicit approval and a new tab preserving old form; both blockers resolved, no circumvented actions. No access token or outbound messages, no tenant-link reset/bill-owner backfill. Still need webhook verification/enablement, patched redeploy, live resident auth checks, menu configuration and user-assisted real LINE linking/test.
