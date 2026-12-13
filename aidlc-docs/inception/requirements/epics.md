# Epics

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Document:** Epics
**Version:** 1.1
**Date:** 2026-12-13
**Status:** Approved for design
**Owner:** Fuad Hasan, learner
**Baseline:** `aidlc-docs/inception/requirements/requirements.md`, `prd.md`, `srs.md` and `user-stories.md`

## Corrected decisions

These decisions change epic scope and acceptance. The affected epics state them
again in their acceptance lines.

| ID | Decision | Epic effect |
|---|---|---|
| D-01 | A future expiry is valid. Invalid means a missing or unparseable expiry, an expiry not after the issue date, or a future issue date. | EP-04 defines the document state and the write rejection; EP-05 enforces it at assignment and trip start. |
| D-02 | Every rule requires English and Bangla templates. Warning rules use document type None. | EP-07 blocks publish on either missing language, reserves the conflict key in both languages, and gives a warning rule a non-null document type key. |
| D-03 | The cool-down is keyed on driver, letter event and subject reference across rule versions. | EP-07 suppresses across rule versions, lets a genuine renewal issue, and refuses a second letter for a re-recorded document. |

## 1. Epic map

| Epic | Name | Graded link | Features | Requirements | Stories |
|---|---|---|---|---|---|
| EP-01 | Identity and users | Supports 01 and 03 | F-01, F-02 | FR-AUTH-01 to FR-AUTH-08, FR-SCP-01 to FR-SCP-03 | US-01, US-02, US-03, US-27, US-28, US-29 |
| EP-02 | Tenancy and audit | 03 | F-03, F-04 | FR-TEN-01 to FR-TEN-05, FR-AUD-01 to FR-AUD-03 | US-04, US-05, US-30 |
| EP-03 | Fleet data | Supports 01 | F-05 | FR-FLT-01 to FR-FLT-03 | US-06, US-07 |
| EP-04 | Document eligibility | Supports 01 | F-06 | FR-FLT-04 to FR-FLT-06, FR-ELG-01 to FR-ELG-03, FR-ELG-07 | US-08, US-10 |
| EP-05 | Assignment gate and dispatch | 01 | F-07, F-08 | FR-ELG-04 to FR-ELG-06, FR-ASG-01 to FR-ASG-06 | US-09, US-11 |
| EP-06 | Mobile trips and idempotency | 02 | F-09, F-10 | FR-MOB-01 to FR-MOB-08 | US-12 to US-15 |
| EP-07 | Rules and letters | 04 and 06 | F-11 to F-14 | FR-TPL-01 to FR-TPL-06, FR-RUL-01 to FR-RUL-06, FR-LTR-01 to FR-LTR-06 | US-16 to US-21 |
| EP-08 | Dry run, console and release quality | 05 and assessment | F-15 to F-18 | FR-DRY-01 to FR-DRY-04, FR-API-01 to FR-API-07, FR-CON-01 to FR-CON-11, FR-OPS-01 to FR-OPS-04, NFR-01 to NFR-18 | US-22 to US-26, US-31 to US-34 |

## 2. EP-01 Identity and users

**Goal.** A named person signs in with a hashed password, receives a short
session, and can do only what their role and scope allow.

**Scope.** Email and password sign-in, the console sign-in contract with lockout,
deactivated-account and silent-refresh behaviour, adaptive hashing, JWT access
and rotating refresh, lockout, logout revocation, user administration through
list, create, edit role, deactivate and reactivate, the two guards, fixed roles,
server-side policies, 401 and 403, driver own-record 404.

**Features.** F-01 Sign-in and session; F-02 User administration.

**Requirements.** FR-AUTH-01 to FR-AUTH-08; FR-SCP-01 to FR-SCP-03.

**Acceptance.**

- A valid sign-in returns an access token and a refresh token.
- Five failures lock the account for 15 minutes and write an audit entry.
- The sign-in screen shows the lockout and deactivated messages, refreshes once
  on 401, and opens the role home.
- A company administrator can list, create, edit the role of, deactivate and
  reactivate a user only in their own company.
- A user cannot deactivate their own account; the attempt returns 409
  `SELF_DEACTIVATION_FORBIDDEN` and changes nothing.
- Deactivating or demoting the last active company administrator returns 409
  `LAST_COMPANY_ADMIN` and changes nothing.
- A missing token returns 401; a wrong role returns 403.
- A driver reading another driver's trip receives 404.

**Dependencies.** None. Every other epic depends on this one.

**Exit.** Sign-in, the sign-in screen contract, user administration, both guard
refusals, the role matrix and own-record 404 pass their API and Playwright tests.

## 3. EP-02 Tenancy and audit

**Goal.** Every row belongs to one client company, every access is scoped from
the token, every foreign identifier returns 404, and every material change is
auditable.

**Scope.** Tenant claim, EF Core query filters, SQL Server row-level security,
company resolution, body and query tenant values ignored, 404 contract,
platform-admin tenant creation and listing, append-only audit, same-transaction
audit, platform administrator tenant switch.

**Features.** F-03 Tenant isolation; F-04 Audit.

**Requirements.** FR-TEN-01 to FR-TEN-05; FR-AUD-01 to FR-AUD-03.

**Acceptance.**

- A user from company A receives 404 for every record of company B.
- A tenant value in a request body does not change scoping.
- A background evaluation reads only its own company's rows.
- A platform administrator creates and lists companies; a duplicate code returns
  409 `DUPLICATE_TENANT_CODE`; creation and listing are audited.
- Every material change has an audit row with actor, before, after and UTC.
- No application role can update or delete audit.
- A platform administrator switch is explicit and audited.

**Dependencies.** EP-01.

**Exit.** Cross-company tests pass on every identifier route; tenant creation and
listing pass their test; audit is append-only.

## 4. EP-03 Fleet data

**Goal.** Fleet staff keep vehicles and drivers current, with bilingual names and
a preferred language for every driver.

**Scope.** Vehicles, drivers with English and Bangla names, employee code,
preferred language, contact fields and active flags. Documents move to EP-04.

**Features.** F-05 Fleet master data.

**Requirements.** FR-FLT-01 to FR-FLT-03.

**Acceptance.**

- A duplicate vehicle registration returns 409.
- A duplicate employee code returns 409.
- A Bangla name round-trips as UTF-8 and is searchable.
- A missing or unsupported preferred language returns 422 naming the field.
- Vehicle and driver lists page and filter.

**Dependencies.** EP-01, EP-02.

**Exit.** Vehicle and driver screens and API tests pass; Bangla round-trips.

## 5. EP-04 Document eligibility

**Goal.** A licence, registration or insurance has a valid state at the action
instant in Dhaka, and a bad date cannot enter the system.

**Scope.** The three document types, issue and expiry dates, renewal and
supersession, active and superseded history, status valid, expiring, expired,
missing and invalid, the Dhaka day boundary, the write rejection and the
eligibility decision for legacy rows.

**Features.** F-06 Documents.

**Requirements.** FR-FLT-04 to FR-FLT-06; FR-ELG-01 to FR-ELG-03; FR-ELG-07.

**Acceptance.**

- D-01 applies. A future expiry is valid. Invalid means a missing or unparseable
  expiry, an expiry not after the issue date, or a future issue date.
- A document expiring today in Dhaka remains valid through 23:59:59.999 and is
  expired at the next Dhaka midnight.
- A document with an invalid date returns 422 at write with the field errors and
  writes nothing; eligibility still fails closed on a legacy row.
- A renewal supersedes the previous document and keeps it readable.
- Status is computed at the requested Dhaka instant as valid, expiring, expired,
  missing or invalid.
- The same decision is returned when the server clock is in UTC or Dhaka.

**Decision touchpoint.** D-01, stated above and in the epic map.

**Dependencies.** EP-03.

**Exit.** Graded item 01's document state is demonstrable in Swagger; the boundary,
invalid-date and future-expiry tests pass.

## 6. EP-05 Assignment gate and dispatch

**Goal.** No assignment or trip start proceeds when a licence, registration or
insurance is expired or invalid at the action instant in Dhaka.

**Scope.** Eligibility at assignment against the planned start and at trip start
against the actual start, 409 `DOCUMENT_EXPIRED`, eligibility snapshot,
assignment create and cancel, trip state machine, no override, foreign-record
404, weekend trips.

**Features.** F-07 Eligibility gate; F-08 Dispatch.

**Requirements.** FR-ELG-04 to FR-ELG-06; FR-ASG-01 to FR-ASG-06.

**Acceptance.**

- D-01 applies. A future expiry never blocks.
- Each of the three document types has its own refusal test.
- A refusal returns 409 `DOCUMENT_EXPIRED`, names the document, its expiry where
  one exists and the checked instant, and writes no assignment row.
- A document that expires between assignment and start blocks the start and
  leaves the trip in its previous state.
- There is no fleet-manager override in v1.
- Exactly one active assignment exists per trip, with an eligibility snapshot.
- An invalid trip transition returns 409 and changes nothing.
- Cancelling an assignment is audited and keeps history.
- A driver, vehicle or trip from another company returns 404.
- Trips may be planned on any calendar day, including Friday and Saturday.

**Decision touchpoint.** D-01, enforced at the assignment gate and the start
re-check.

**Dependencies.** EP-04.

**Exit.** Graded item 01 is demonstrable in Swagger; the refusal, no-row and
start-recheck tests pass.

## 7. EP-06 Mobile trips and idempotency

**Goal.** A driver on a weak network sees today in one call and can start or
complete a trip without a retry creating a second trip.

**Scope.** `/api/mobile/v1`, one-call day, start and complete, mandatory
`Idempotency-Key`, request hash and stored response, replay, conflict, missing
key, unknown version, own-record 404, eligibility re-check at start.

**Features.** F-09 Mobile day; F-10 Mobile trips.

**Requirements.** FR-MOB-01 to FR-MOB-08.

**Acceptance.**

- Ten identical starts with one key produce one transition and ten identical
  responses.
- The same key with a different body returns 409 and changes nothing.
- A missing key returns 400 naming the header.
- A repeated complete does not change the completion instant.
- An unknown version returns 404.
- The day payload carries profile, assignment, vehicle, documents, warnings and
  the Dhaka date.
- A mobile read or write for another driver returns 404.
- Trip start re-runs eligibility before any state change.

**Dependencies.** EP-05.

**Exit.** Graded item 02 is demonstrable in Swagger; the retry and conflict tests
pass.

## 8. EP-07 Rules and letters

**Goal.** HR writes a rule as data, publishes it only with both languages, and
the rule sends one letter per episode in the driver's language, retried to a
visible dead letter.

**Scope.** Plain-text templates with code, language, version and approval;
per-event placeholder whitelist; whitelist renderer; draft, validate, publish,
disable; conflict key reserved in both languages; warning rules with document
type None; version history; bilingual requirement; exact fire date; catch-up
once; weekend shift; cool-down suppression; the subject reference; renewal versus
re-record; rendered letter record; immutability; outbox in the same transaction;
backoff; maximum attempts; dead letter; resend.

**Features.** F-11 Templates; F-12 Rules; F-13 Letters; F-14 Delivery.

**Requirements.** FR-TPL-01 to FR-TPL-06; FR-RUL-01 to FR-RUL-06; FR-LTR-01 to
FR-LTR-06.

**Acceptance.**

- Validation returns every error at once.
- D-02 applies. A rule missing the English template or the Bangla template
  cannot publish; English-only and Bangla-only rules are out of scope; a warning
  rule uses document type None.
- The conflict key is company, event, document type, template code and language,
  reserved in both languages; a second rule with the same key returns 409 and
  names the existing rule.
- A published rule cannot be edited; a change creates version n+1.
- A template with an unknown placeholder fails validation; a script element is
  preserved as text and encoded, never executed.
- English and Bangla templates with the same placeholders both render.
- The rule fires at the exact fire date; a missed day catches up once; a Friday
  or Saturday fire date dispatches on the next working day.
- D-03 applies. The cool-down is keyed on driver, letter event and subject
  reference across rule versions. A second letter for that key inside the
  cool-down is suppressed with a reason and a lift date.
- A renewed document creates a new subject reference and may issue immediately;
  a re-record of the same document does not create a new episode.
- A letter is stored before send and is immutable; a template change after issue
  does not alter it.
- A failed send retries at 1, 5, 15 and 60 minutes and then 6 hours, dead-letters
  after the maximum, and is visible and resendable.

**Decision touchpoints.** D-02 and D-03, stated above.

**Dependencies.** EP-02 for tenancy and audit; EP-04 for document subjects.

**Exit.** Graded items 04 and 06 are demonstrable; one letter per episode,
bilingual publish and delivery retry pass.

## 9. EP-08 Dry run, console and release quality

**Goal.** HR previews a rule with zero side effects; the console operates the ten
screens; the submission is testable, documented and clean.

**Scope.** Dry run over the live engine, candidate detail, counts, zero writes;
search in Bangla and English; paging; problem details; OpenAPI; the ten console
screens; Playwright; migrations, seed, one-command start; coverage, lint, README
and SUBMISSION.

**Features.** F-15 Dry run; F-16 Search and paging; F-17 Console; F-18 Contract
and operations.

**Requirements.** FR-DRY-01 to FR-DRY-04; FR-API-01 to FR-API-07; FR-CON-01 to
FR-CON-11; FR-OPS-01 to FR-OPS-04; NFR-01 to NFR-18.

**Acceptance.**

- A dry run writes no letter, outbox, suppression or attempt row and sends no
  email.
- The dry run and live evaluation agree on the same fixture.
- A suppressed candidate shows its reason and lift date.
- Search matches Bangla and English names.
- Page size above 100 is capped; sort and filter are stable.
- 422 names fields; 409 has a stable code; 404 does not leak existence.
- The OpenAPI file matches every route, including the tenant routes.
- All ten screen requirements pass their Playwright flows, including sign-in,
  the two guards, the dispatch refusal and the dry run.
- `make test` runs all suites and writes coverage.
- Lint reports nothing; no secret is in history; health endpoints report
  readiness.

**Dependencies.** EP-06 and EP-07 for the API surfaces; EP-01 for sign-in.

**Exit.** Graded item 05 is demonstrable; the definition of done in
`requirements.md` is met.

## 10. Epic dependency graph

```text
EP-01 → EP-02
EP-02 → EP-03
EP-02 → EP-07
EP-03 → EP-04
EP-04 → EP-05
EP-04 → EP-07
EP-05 → EP-06
EP-06 → EP-08
EP-07 → EP-08
```

Text fallback: EP-01 is the root. EP-02 follows. EP-03 and EP-07 can start
after EP-02. EP-04 follows EP-03. EP-05 and EP-07 follow EP-04. EP-06 follows
EP-05. EP-08 follows EP-06 and EP-07 and closes the release. EP-07 has two
parents: EP-02 for tenancy and audit, and EP-04 for document subjects.

## 11. Story map

| Epic | Stories |
|---|---|
| EP-01 | US-01, US-02, US-03, US-27, US-28, US-29 |
| EP-02 | US-04, US-05, US-30 |
| EP-03 | US-06, US-07 |
| EP-04 | US-08, US-10 |
| EP-05 | US-09, US-11 |
| EP-06 | US-12, US-13, US-14, US-15 |
| EP-07 | US-16, US-17, US-18, US-19, US-20, US-21 |
| EP-08 | US-22, US-23, US-24, US-25, US-26, US-31, US-32, US-33, US-34 |

## 12. Revision note

**2026-12-13.** Version 1.1 re-slices the eight epics to the names in the brief
and applies the corrected decisions.

- EP-03 narrows to fleet data; document eligibility moves to EP-04.
- EP-04 narrows to document state; the assignment gate and dispatch move to
  EP-05.
- EP-05 takes the assignment gate and dispatch; mobile moves to EP-06; rules and
  letters merge into EP-07; EP-08 keeps dry run, console and release quality.
- Stories move with the work: US-08 and US-10 to EP-04; US-09 and US-11 to EP-05;
  US-16 to US-21 to EP-07.
- The Features column is added. FR-AUTH-06 to FR-AUTH-08 join EP-01; FR-TEN-05
  joins EP-02; FR-RUL-06 sits in EP-07; FR-CON-03 to FR-CON-11, NFR-17 and
  NFR-18 join EP-08.
- D-01 is in EP-04 and EP-05; D-02 and D-03 are in EP-07.
- The dependency graph is redrawn. EP-07 has two parents: EP-02 for tenancy and
  EP-04 for document subjects.
- The story map also adds US-27 to US-29 to EP-01, US-30 to EP-02 and US-31 to
  US-34 to EP-08.

The eight epic IDs are retained; EP-04 to EP-07 carry new meanings. No epic ID
was retired.

## 13. Approval

| Gate | Approver | Date |
|---|---|---|
| Epics | Fuad Hasan, under the initial standing instruction to run inception | 2026-12-11 |
| Decision correction | Fuad Hasan, requested on his behalf | 2026-12-13 |

BMAD agent: Sofia


## Version 1.2 - Gap remediation epics

### EP-09 HR automation

**Goal.** Letters appear without a human pressing a button, warnings are possible
outside document expiry, and a rule change keeps its history.

- A daily evaluator runs each published rule once per Dhaka day with one catch-up
  run after downtime. (FR-HR-15, US-35)
- A warning episode can be recorded and a warning rule issues one letter per
  episode. (FR-HR-16, US-36)
- A published rule is immutable; a change creates version n+1 and earlier
  versions stay readable. (FR-HR-17, US-37)
- Delivery recipients come from the rule and the letter status follows delivery.
  (FR-HR-21, FR-HR-22, US-41, US-42)

### EP-10 Console completion and quality

**Goal.** HR can operate the whole letter lifecycle from the console, and the
build is provably complete.

- Edit, run, version, disable with a reason, manage templates, print a letter and
  see expiring/pending/dead-letter lists. (FR-HR-18 to FR-HR-26, US-38 to US-45)
- Named assignment, fire-date and catch-up tests; assignment-refusal and dry-run
  UI flows; console coverage at least 65 percent. (FR-Q-01 to FR-Q-06, US-48)
- Row-level security, transactional audit, exact idempotent refusal replay, no
  angle-bracket placeholders, configured seed passwords. (FR-Q-03 to FR-Q-08)

## Revision history

- **2026-12-14.** Version 1.2 adds EP-09 and EP-10.
