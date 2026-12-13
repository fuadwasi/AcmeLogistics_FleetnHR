# Unit of Work

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Document:** Unit decomposition
**Version:** 1.1
**Date:** 2026-12-13
**Status:** Unit gate approved; construction ready
**Owner:** Fuad Hasan, learner

## 1. Decomposition approach

The system is one deployable modular monolith with eight development units. A
unit is a vertical slice: it delivers working behaviour, its tests and its
evidence. Units are ordered by dependency, not by layer. Each unit is completed
before the next starts, so the graded behaviours become demonstrable in
Swagger in the order below.

## 2. Units

### U-01 Platform foundation

**Scope.** Solution skeleton, SQL Server, migrations, seed shell, Identity,
users, roles, JWT and refresh, lockout, tenant context, query filter, row-level
security, audit, problem details base, health, tenant provisioning, the console
sign-in contract, no self-deactivation and the last active company administrator
guard.

**Inputs.** Requirements FR-AUTH-01 to FR-AUTH-08, FR-SCP, FR-TEN-01 to
FR-TEN-05, FR-AUD, FR-API-01, FR-OPS; architecture sections 4, 9, 10, 13.

**Outputs.** Working sign-in and user CRUD; sign-in screen contract; tenant
create and list; cross-company 404 tests; guard refusals; audit interceptor;
migration 1; health endpoints; OpenAPI base.

**Definition of done.** A user signs in, a company administrator manages and
reactivates users, a platform administrator creates a company, both guard
refusals hold, a foreign record returns 404, and every material change writes
audit.

**Stories.** US-01, US-02, US-03, US-04, US-05, US-27, US-28, US-29, US-30.

### U-02 Fleet master data and documents

**Scope.** Vehicles, drivers with English and Bangla names, preferred language,
licence, registration and insurance, renewal, supersession, Dhaka status,
bilingual search and paging, and the D-01 document dates: issue date not in the
future, expiry after issue, a future expiry valid, an invalid date rejected at
write.

**Inputs.** FR-FLT-01 to FR-FLT-06, FR-API-02, FR-API-03; architecture section 4;
ERD Document, Driver, Vehicle.

**Outputs.** Fleet API and migration; document status; bilingual search; seed
fleet and documents; D-01 write validation.

**Definition of done.** A fleet manager records a vehicle, a driver and the
three documents; an invalid date returns 422 and writes nothing; a future expiry
is accepted; status is correct on both sides of Dhaka midnight.

**Stories.** US-06, US-07, US-08.

### U-03 Eligibility, assignment and dispatch gate

**Scope.** Eligibility service, Dhaka boundary, D-01 enforcement, missing and
invalid expiry, future issue date, future expiry valid, assignment create and
cancel, eligibility snapshot, trip state machine, trip start re-check, 409
contract, no override.

**Inputs.** FR-ELG, FR-ASG; architecture section 5; ERD Assignment, Trip.

**Outputs.** Eligibility endpoint; assignment endpoints; trip endpoints; named
boundary tests; refusal contract.

**Definition of done.** An expired or invalid document blocks assignment and
start; a future expiry never blocks; no row is written on refusal; the snapshot
is stored on success.

**Stories.** US-09, US-10, US-11.

### U-04 Mobile API and idempotency

**Scope.** `/api/mobile/v1`, one-call day, start and complete, idempotency store,
request hash, replay, conflict, missing key, unknown version, own-record 404,
eligibility re-check at start.

**Inputs.** FR-MOB; architecture section 6; ERD IdempotencyRecord.

**Outputs.** Mobile routes; idempotency middleware or filter; migration; named
retry tests.

**Definition of done.** Ten retries produce one trip; a different body returns
409; an unknown version returns 404.

**Stories.** US-12, US-13, US-14, US-15.

### U-05 Templates and rules

**Scope.** Plain-text templates, approval, whitelist placeholders, renderer,
draft, validate-all-errors, publish, per-language conflict key reserved for both
English and Bangla, warning rules with document type None, immutable version,
disable, version history.

**Inputs.** FR-TPL, FR-RUL; architecture sections 3 and 11; ERD LetterTemplate,
LetterRule, LetterRuleConflictKey.

**Outputs.** Template and rule APIs; conflict key table with one English and one
Bangla row per published rule; validation output; version history; seed bilingual
templates and rules.

**Definition of done.** A rule publishes only with approved English and Bangla
templates; a missing English or Bangla template blocks; a warning rule uses
document type None; a conflict returns 409; a published rule cannot be edited.

**Stories.** US-16, US-17, US-18.

### U-06 Letters, cool-down and outbox

**Scope.** Exact fire date, working-day shift, catch-up, cool-down keyed on
driver, letter event and subject reference across rule versions, suppression,
renewal episode, EventType on Letter and LetterSuppression, the subject
reference DocumentType:DocumentNumber:IssueDate, the exact-rule unique key,
rendered letter, immutability, outbox, backoff, dead-letter, resend.

**Inputs.** FR-LTR, FR-RUL-06; architecture section 11; ERD Letter,
LetterSuppression, OutboxMessage.

**Outputs.** Letter evaluation; letter API; outbox dispatcher; retry and
dead-letter; named delivery tests.

**Definition of done.** One letter per episode; a renewed document creates a new
episode; a re-record of the same document does not; the cool-down spans rule
versions; a failed send reaches dead-letter visibly.

**Stories.** US-19, US-20, US-21.

### U-07 Dry run and read models

**Scope.** Dry run over the live engine, read-only guard, candidate detail,
counts, suppression detail; search and paging refinements; dashboard read
models; audit query.

**Inputs.** FR-DRY, FR-API-02, FR-API-03, FR-AUD; architecture sections 10 and
11.

**Outputs.** Dry-run endpoint; read models; zero-write test; live-versus-dry
agreement test.

**Definition of done.** A dry run writes nothing and agrees with a live
evaluation on the same fixture.

**Stories.** US-22, US-23.

### U-08 Console and release harness

**Scope.** Angular shell, sign-in, guard, interceptor, menu, ten screens with one
requirement each, FR-CON-03 to FR-CON-11, Playwright flows, WCAG 2.1 AA across
all ten screens, README, OpenAPI export, coverage, lint, one-command start.

**Inputs.** FR-CON-01 to FR-CON-11, FR-OPS, NFR-17, NFR-18, all API contracts;
architecture section 14.

**Outputs.** Console; Playwright suite; OpenAPI file; README; SUBMISSION; green
build.

**Definition of done.** 10 of 10 screen requirements pass in a browser; all ten
screens meet WCAG 2.1 AA; sign-in, the two guards, refusal and dry run pass;
`make test` and `make lint` pass from a clean clone.

**Stories.** US-24, US-25, US-26, US-31, US-32, US-33, US-34.

## 2.1 Corrected decisions in units

| Decision | Owning units | Unit obligation |
|---|---|---|
| D-01 | U-02, U-03 | U-02 rejects a missing or unparseable expiry, an expiry not after the issue date, and a future issue date at write with 422; a future expiry is accepted. U-03 enforces the same rule at assignment and trip start and fails closed for a legacy row. U-08 displays the decision, never recomputes it. |
| D-02 | U-05, U-06 | U-05 requires approved English and Bangla templates for every rule, reserves both language keys, and uses document type None for a warning. U-06 renders the driver's language with no silent fallback. U-08 displays the decision. |
| D-03 | U-06 | U-06 carries `EventType` on Letter and LetterSuppression, uses the subject reference DocumentType:DocumentNumber:IssueDate, keys the cool-down on driver, letter event and subject reference across rule versions, and keeps the exact-rule unique key. U-08 displays the decision. |

## 3. Code organisation strategy

```text
Acme_Logistics/
  api/
    Acme.Domain/
      Entities/
      ValueObjects/
      Rules/
    Acme.Application/
      UseCases/
      Validation/
      Eligibility/
      Letters/
      Rendering/
    Acme.Infrastructure/
      Persistence/
      Migrations/
      Identity/
      Outbox/
      Audit/
    Acme.Api/
      Controllers/
      Contracts/
      Middleware/
      OpenApi/
    Dockerfile
    .dockerignore
  tests/
    unit/
    api/
  web/
    src/app/
      core/
      shared/
      features/
    Dockerfile
    .dockerignore
  e2e/
  docker-compose.yml
  Makefile
  docs/api/openapi.yaml
```

The solution skeleton is created only after the design gate and the unit gate
are approved. No feature code exists before that point.

## 4. Unit completion rules

1. A unit ends with its migration, seed changes, API tests and named unit tests.
2. A unit is demonstrable in Swagger before the next unit starts.
3. A unit commits with a typed message and no AI co-author.
4. A unit does not start with a failing test from the previous unit.
5. A unit that changes the schema updates the ERD in the same change.
6. A unit that changes a route updates the OpenAPI file in the same change.
7. The unit that owns D-01, D-02 or D-03 runs its named decision tests before
   the unit is done.

## 5. Approval

| Gate | Approver | Date |
|---|---|---|
| Unit of work | Fuad Hasan, under the initial standing instruction to run inception | 2026-12-11 |
| Unit refresh | Fuad Hasan, requested on his behalf | 2026-12-13 |
| Unit gate | Fuad Hasan, requested on his behalf | 2026-12-13 |

BMAD agent: Sofia
