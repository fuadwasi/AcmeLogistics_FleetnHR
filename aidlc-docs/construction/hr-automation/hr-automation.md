# HR Automation and Console Completion

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Date:** 2026-12-14
**Scope:** the HR gaps from `project-3-missing-features.md`, implemented after the
gap analysis in `aidlc-docs/inception/plans/gap-remediation-plan.md`.

## 1. Delivered

| Feature | Implementation |
|---|---|
| Daily evaluation | `RuleEvaluationWorker` runs every 15 minutes, evaluates each published rule from its stored last Dhaka date to today, and issues through the shared pipeline. The marker (`RuleEvaluationRuns`) gives one catch-up run, and the letter unique key makes a second run in a day a no-op. |
| Warning letters | `WarningEpisode` records a driver, reason and actor. The warning rule evaluates episodes inside the range and issues one letter per episode with the episode id as the subject reference. A published "Driver warning" rule is ensured for every tenant on startup. |
| Rule versioning | `POST /rules/{id}/new-version` clones a rule into a draft n+1 with the same lineage. Publishing n+1 marks earlier versions `superseded`, releases their conflict keys and reserves the new ones. `GET /rules/{id}/versions` returns the history; earlier versions stay readable. |
| Recipients | `RecipientRoles` now drives outbox rows. The driver address comes from the driver record; fleet manager and HR come from active users with that role. |
| Delivery truth | The dispatcher updates `Letter.Status` to sent, failed or dead_letter with the retry outcome; the attempt limit comes from `OUTBOX:MAX_ATTEMPTS`. |
| Disable reason | Disable requires a reason, stores `DisableReason`, deactivates the conflict keys and audits the reason. |
| Live run guard | A live run is limited to today; a future range returns 422. A template render failure returns 409 `TEMPLATE_RENDER_FAILED` and writes nothing. |
| Print view | `GET /letters/{id}/print` returns a print-friendly HTML document; the console shows it in a modal iframe. |
| Dashboard lists | `GET /dashboard/summary` returns expiring documents, pending letters and dead letters with owners and counts; the console renders three lists. |
| Console | Rules page: create, edit draft, validate, publish, run, new version, history, disable with reason, and a warnings section with episode creation. New Templates page: list, create a language version, approve. Letters page: print view. |
| Mail sink | `docker-compose.yml` adds Mailpit (SMTP 1025, UI 8025) so the Docker path can demonstrate delivery, retry and dead-letter. |

## 2. API surface added

`GET/POST /api/v1/warnings`, `GET /api/v1/rules/{id}/versions`,
`POST /api/v1/rules/{id}/new-version`, `GET /api/v1/letters/{id}/print`,
`GET /api/v1/dashboard/summary`. Disable now takes `{ "reason": "..." }`.
OpenAPI: 46 paths, 61 operations.

## 3. Data

Migration `20261213213213_AddWarningsAndRuleRuns` adds `WarningEpisodes` and
`RuleEvaluationRuns` (unique per tenant and rule). Letter status values are
unchanged; `superseded` is added to rule statuses.

## 4. Verification

```text
dotnet test   20 unit + 84 API passed
ng test       12 Angular tests passed
playwright    23 tests passed (rules edit/run/history/disable, warning,
              templates, print, dry run, assignment refusal, dashboard lists)
make lint     exit 0
```

Live checks on https://erp.radiowavehub.com (`e2e/live-check9.mjs`, 11/11):
dashboard lists, warning recorded from the UI, warning rule issued one letter,
version history, template created and approved, print view opened.

## 5. Remaining from the audit

Open items tracked in the traceability matrix: transactional audit (Q-06),
idempotent refusal replay body (Q-07), row-level security (Q-05), console
coverage to 65 percent (Q-06), and documented seed-password handling.
