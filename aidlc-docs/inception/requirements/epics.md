# Epics

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Document:** Epics
**Version:** 1.0
**Date:** 2026-12-11
**Status:** Approved for design
**Owner:** Fuad Hasan, learner

## 1. Epic map

| Epic | Name | Graded link | Requirements | Stories |
|---|---|---|---|---|
| EP-01 | Identity, sessions and access | Supports 01 and 03 | FR-AUTH-01 to FR-AUTH-05, FR-SCP-01 to FR-SCP-03 | US-01, US-02, US-03 |
| EP-02 | Tenancy, audit and isolation | 03 | FR-TEN-01 to FR-TEN-04, FR-AUD-01 to FR-AUD-03 | US-04, US-05 |
| EP-03 | Fleet master data and documents | Supports 01 | FR-FLT-01 to FR-FLT-06 | US-06, US-07, US-08 |
| EP-04 | Eligibility, assignment and dispatch gate | 01 | FR-ELG-01 to FR-ELG-07, FR-ASG-01 to FR-ASG-06 | US-09, US-10, US-11 |
| EP-05 | Versioned mobile trips and idempotency | 02 | FR-MOB-01 to FR-MOB-08 | US-12, US-13, US-14, US-15 |
| EP-06 | Templates and rules as data | 04 and 06 | FR-TPL-01 to FR-TPL-06, FR-RUL-01 to FR-RUL-05 | US-16, US-17, US-18 |
| EP-07 | Letters, cool-down and delivery | 04 | FR-LTR-01 to FR-LTR-06, FR-RUL-06 | US-19, US-20, US-21 |
| EP-08 | Dry run, console and release quality | 05 and assessment | FR-DRY-01 to FR-DRY-04, FR-API-01 to FR-API-07, FR-CON-01, FR-CON-02, FR-OPS-01 to FR-OPS-04, NFR-01 to NFR-16 | US-22, US-23, US-24, US-25, US-26 |

## 2. EP-01 Identity, sessions and access

**Goal.** A named person signs in with a hashed password, receives a short
session, and can do only what their role and scope allow.

**Scope.** Email and password sign-in, adaptive hashing, JWT access and rotating
refresh, lockout, logout revocation, user administration, fixed roles,
deactivation, server-side policies, 401 and 403, driver own-record 404.

**Acceptance.**

- A valid sign-in returns an access token and a refresh token.
- Five failures lock the account for 15 minutes and write an audit entry.
- A company administrator can create, edit and deactivate a user only in their
  own company.
- A missing token returns 401; a wrong role returns 403.
- A driver reading another driver's trip receives 404.

**Dependencies.** None. Every other epic depends on this one.

**Exit.** Sign-in, user CRUD, role matrix and own-record 404 pass their API
tests.

## 3. EP-02 Tenancy, audit and isolation

**Goal.** Every row belongs to one client company, every access is scoped from
the token, every foreign identifier returns 404, and every material change is
auditable.

**Scope.** Tenant claim, EF Core query filters, SQL Server row-level security,
company resolution, body and query tenant values ignored, 404 contract,
append-only audit, same-transaction audit, platform administrator tenant switch.

**Acceptance.**

- A user from company A receives 404 for every record of company B.
- A tenant value in a request body does not change scoping.
- A background evaluation reads only its own company's rows.
- Every material change has an audit row with actor, before, after and UTC.
- No application role can update or delete audit.
- A platform administrator switch is explicit and audited.

**Dependencies.** EP-01.

**Exit.** Cross-company tests pass on every identifier route; audit is
append-only.

## 4. EP-03 Fleet master data and documents

**Goal.** Fleet staff keep vehicles, drivers and the three document types
current, with bilingual names and a Dhaka status.

**Scope.** Vehicles, drivers with English and Bangla names and preferred
language, licence, registration and insurance, renewal and supersession, active
and superseded history, status valid, expiring, expired and missing.

**Acceptance.**

- A duplicate registration returns 409; a duplicate employee code returns 409.
- A Bangla name round-trips as UTF-8 and is searchable.
- Expiry before issue returns 422 and writes nothing.
- A renewal supersedes the previous document and keeps it readable.
- Status is computed at the requested Dhaka instant.

**Dependencies.** EP-01, EP-02.

**Exit.** Fleet and document screens and API tests pass; expiry status is
correct on both sides of midnight.

## 5. EP-04 Eligibility, assignment and dispatch gate

**Goal.** No assignment or trip start proceeds when a licence, registration or
insurance is expired or invalid at the action instant in Dhaka.

**Scope.** Eligibility service, three document types, planned start and actual
start, boundary rules, missing and invalid expiry, 409 `DOCUMENT_EXPIRED`,
eligibility snapshot, assignment create and cancel, trip state machine, no
override.

**Acceptance.**

- Each of the three document types has its own refusal test.
- A document expiring today in Dhaka permits an assignment later that day.
- A document expired at midnight Dhaka blocks.
- A missing or unparseable expiry, or one not after the issue date, blocks as invalid. A future expiry is valid.
- A refusal writes no assignment row and names the document, expiry and checked
  instant.
- A document that expires between assignment and start blocks the start and
  leaves the trip planned.
- A driver, vehicle or trip from another company returns 404.

**Dependencies.** EP-03.

**Exit.** The graded item 01 is demonstrable in Swagger and covered by named
tests.

## 6. EP-05 Versioned mobile trips and idempotency

**Goal.** A driver on a weak network sees today in one call and can start or
complete a trip without a retry creating a second trip.

**Scope.** `/api/mobile/v1`, one-call day, start and complete, mandatory
`Idempotency-Key`, request hash and stored response, replay, conflict, missing
key, unknown version, own-record 404, eligibility re-check at start.

**Acceptance.**

- Ten identical starts with one key produce one transition and ten identical
  responses.
- The same key with a different body returns 409 and changes nothing.
- A missing key returns 400 naming the header.
- A repeated complete does not change the completion instant.
- An unknown version returns 404.
- The day payload carries profile, assignment, vehicle, documents, warnings and
  the Dhaka date.

**Dependencies.** EP-04.

**Exit.** The graded item 02 is demonstrable in Swagger; the retry and conflict
tests pass.

## 7. EP-06 Templates and rules as data

**Goal.** HR writes a rule as data, validates it, publishes an immutable version
and cannot create a clashing rule.

**Scope.** Plain-text templates with code, language, version and approval;
per-event placeholder whitelist; whitelist renderer; draft, validate, publish,
disable; per-language conflict key; version history; bilingual requirement.

**Acceptance.**

- Validation returns every error at once.
- A rule missing the Bangla template cannot publish.
- A second rule with the same conflict key returns 409 and names the existing
  rule.
- A published rule cannot be edited; a change creates version n+1.
- A template with an unknown placeholder fails validation.
- A script element is preserved as text and encoded, never executed.
- English and Bangla templates with the same placeholders both render.

**Dependencies.** EP-02.

**Exit.** The graded item 06 is demonstrable; a rule publishes and a conflict is
refused.

## 8. EP-07 Letters, cool-down and delivery

**Goal.** A rule sends one letter per episode, in the driver's language, stores
it before sending, and retries a failed email to a visible dead letter.

**Scope.** Exact fire date, catch-up once, weekend shift, cool-down suppression,
renewal episode, rendered letter record, immutability, outbox in the same
transaction, backoff, maximum attempts, dead letter, resend.

**Acceptance.**

- A fire-date run creates one letter.
- A missed day catches up once.
- A letter inside the cool-down is suppressed with a reason and lift date.
- A renewed document creates a new subject reference and may issue immediately.
- A different driver receives a separate letter.
- Ten evaluations on the fire date create one letter.
- A failed send retries and dead-letters visibly.
- A template change after issue does not alter the stored letter.

**Dependencies.** EP-06.

**Exit.** The graded item 04 is demonstrable; one letter per episode and delivery
retry pass.

## 9. EP-08 Dry run, console and release quality

**Goal.** HR previews a rule with zero side effects; the console operates the
ten screens; the submission is testable, documented and clean.

**Scope.** Dry run over the live engine, candidate detail, counts, zero writes;
search in Bangla and English; paging; problem details; OpenAPI; ten console
screens; Playwright; migrations, seed, one-command start; coverage, lint,
README and SUBMISSION.

**Acceptance.**

- A dry run writes no letter, outbox, suppression or attempt row and sends no
  email.
- The dry run and live evaluation agree on the same fixture.
- A suppressed candidate shows its reason and lift date.
- Search matches Bangla and English names.
- Page size above 100 is capped.
- 422 names fields; 409 has a stable code; 404 does not leak existence.
- The OpenAPI file matches every route.
- The ten screens pass their Playwright flows.
- `make test` runs all suites and writes coverage.
- Lint reports nothing; no secret is in history.

**Dependencies.** EP-05 and EP-07 for the API surfaces; EP-01 for sign-in.

**Exit.** The graded item 05 is demonstrable; the definition of done in
`requirements.md` is met.

## 10. Epic dependency graph

```text
EP-01 Identity
  |
  v
EP-02 Tenancy and audit
  |
  +--> EP-03 Fleet and documents
  |      |
  |      v
  |    EP-04 Eligibility and assignment
  |      |
  |      v
  |    EP-05 Mobile trips
  |
  +--> EP-06 Templates and rules
         |
         v
       EP-07 Letters and delivery
         |
         v
       EP-08 Dry run, console and release quality
```

Text fallback: EP-01 is the root. EP-02 follows. EP-03 and EP-06 can run in
parallel after EP-02. EP-04 follows EP-03. EP-05 follows EP-04. EP-07 follows
EP-06. EP-08 follows EP-05 and EP-07 and closes the release.

## 11. Story map

| Epic | Stories |
|---|---|
| EP-01 | US-01, US-02, US-03 |
| EP-02 | US-04, US-05 |
| EP-03 | US-06, US-07, US-08 |
| EP-04 | US-09, US-10, US-11 |
| EP-05 | US-12, US-13, US-14, US-15 |
| EP-06 | US-16, US-17, US-18 |
| EP-07 | US-19, US-20, US-21 |
| EP-08 | US-22, US-23, US-24, US-25, US-26 |

## 12. Approval

| Gate | Approver | Date |
|---|---|---|
| Epics | Fuad Hasan, under the initial standing instruction to run inception | 2026-12-11 |

BMAD agent: Sofia
