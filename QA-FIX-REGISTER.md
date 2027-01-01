# QA Audit — Fix Register

Branch: `claude/eager-shannon-zzy7k5` · **Not merged to `main`, not deployed** (awaiting your review).
Scope: the four demo sites — Romeoville, CBC, Aurelia, Apex. All changes made on a
separate branch against isolated local/in-memory test data; no deployed data, real
enquiries, live records or payment records were touched.

Test totals after the work: **Romeoville 20 · Aurelia 20 · CBC 18 · Apex 18** (was 16/16/13/14).
Every fix below ships with a regression test that fails on the old code.

---

## Batch A — core correctness (committed earlier: c2cbc4d, 0daadfa, 4c831e7)

| Ref | Issue | Fix | Sites |
|---|---|---|---|
| SH-05 | Enquiry "open stage" + "follow-up due" filters combined with OR, so each widened the list instead of narrowing it | Combined with AND; "due" now also requires a non-null date `<= today` | all 4 |
| SH-04 | Price sort interleaved USD and GH₵, and sale with rent, producing a meaningless order | Sort groups by listing then currency, then price; "newest" unchanged | Romeoville, Aurelia |
| SH-03 | Mortgage/deposit calculators silently clamped out-of-range inputs, showing misleading figures | Inputs validated against each field's min/max; invalid input shows "Enter valid figures" and names the bad field | Romeoville, Aurelia, CBC |
| RV-04 / AR-04 | Catalogue heading ignored the active type/period filter | Heading reflects type + listing ("Land to rent", "Apartments for sale") | Romeoville, Aurelia |
| APX-02 | Flagship campaign kept the previous car's image/headline when the vehicle was switched (Porsche copy on a Corolla) | Switching the campaign vehicle clears the old hero image and regenerates unedited copy from the new car | Apex |
| CBC-04 | Estate-page enquiries recorded no estate, so the lead lost its context | Estate carried through to the enquiry; admin list and detail show it | CBC |
| CBC-07 | Reservation agreed price did not follow the selected plot | Agreed price prefills from the plot (unless manually typed) | CBC |
| RV-03 / SH-09 | Admin tables overflowed on a phone; the Edit action was off-screen | Admin tables collapse to labelled cards < 760px | Romeoville (extended in Batch B) |
| AR-02 | Low-contrast nav over the bright hero | Stronger scrim + text-shadow on the home header | Aurelia |
| CBC-06 | Prices wrapped mid-figure | `white-space: nowrap` on price cells | CBC |

## Batch B — accessibility & responsive (commits 2bd77e2, 69fdc9e)

| Ref | Issue | Fix | Sites |
|---|---|---|---|
| SH-06 | Gallery lightbox always opened the first photo, regardless of which thumbnail was clicked; it was not an accessible dialog | Opens the photo actually shown; `role="dialog"` + `aria-modal`, focus moved in and restored on close, focus trap, main image keyboard-operable | Romeoville, Aurelia, Apex |
| SH-09 | Admin list tables clipped columns/actions on a phone | Stacked labelled cards < 760px across listings + enquiries (and CBC plots, Apex vehicles). Apex rule added to its own theme | all 4 |
| SH-08 | Apex admin accepted any model year (e.g. 3000 or 5) | Year validated to 1950..next year; property sites already validated required fields, enums, non-negative numbers and upload size/type with clear messages | Apex |

## Batch C — production-readiness (commits 913e8f5, ee6f5a9, 45c1d8e)

| Ref | Issue | Fix | Sites |
|---|---|---|---|
| SH-01 | The snapshot saver swallowed a failed Blob upload and let the request return success, so a change the user saw "saved" was silently lost on the next cold start | The saver now rejects on upload failure (queue stays alive to retry), and the request answers **503** instead of reporting false success | all 7 apps (shared `persist.js`) |
| SH-02 | Romeoville/Aurelia/Apex injected demo listings into any empty DB, so a real client's first boot seeded sample stock | Sample seeding gated behind a demo flag (on by default; live demos unchanged). A real deployment sets `SEED_DEMO=off` (or `REAL_MODE=on`) for an empty catalogue with only its admin login. CBC already gated this | Romeoville, Aurelia, Apex |
| SH-02 | Fail-fast on missing secrets | Already present: all sites throw if `SESSION_SECRET`/`ADMIN_PASSWORD` are missing in production. Each client already has a separate Vercel project, Blob store and database | all 4 (verified) |
| CBC-01 | Reservation was not atomic — two requests could both pass the "is it available?" check and create two active sales on one plot | `createSale` claims the plot in a transaction with a conditional UPDATE; the loser rolls back with `PLOT_UNAVAILABLE` and the route answers 409 | CBC |
| CBC-02 | Payments could be hard-deleted, destroying the audit trail | Payments are an **immutable ledger**: "Remove" now voids a row (records `voided_on`/`voided_by`); every total (sale paid, plot status, dashboard, owing filter) excludes voided rows; the sale page marks voided payments and confirms first | CBC |
| CBC-03 | Milestone/status should follow the ledger | Plot status is already derived from payments (`syncPlotStatus`: no active sale → available, active → reserved, fully paid → sold). The documentation milestones (survey, indenture, …) are legitimately manual steps, not payment-derived | CBC |

---

## Not done in this pass — needs your decision

**SH-01, multi-instance concurrency (the deeper half).** The snapshot model is still
"one SQLite file per instance; last upload wins," so two Vercel instances writing at
the same moment can still lose one change. Fixing this properly means moving off the
Blob-snapshot model to a hosted transactional database. You chose a **free-tier managed
service** when we scoped this. It is a real migration (async rewrite of every query in
four apps, plus tests), so rather than spend that effort speculatively I've left it for
an explicit go-ahead. My recommendation, matching the plan's "don't over-invest before a
client commits": do this migration for the **first site a client actually signs**, on
**Turso (libSQL)** — it keeps SQLite SQL, so the churn is async/await plumbing, not a
dialect rewrite. The fail-closed 503 behaviour above already removes the worst symptom
(silent data loss on a failed save) in the meantime.

Everything else in the audit is addressed and tested. Nothing is merged or deployed.
