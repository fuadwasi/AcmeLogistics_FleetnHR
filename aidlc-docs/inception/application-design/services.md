# Services

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Document:** Service definitions and orchestration
**Version:** 1.0
**Date:** 2026-12-11
**Status:** Approved for design
**Owner:** Fuad Hasan, learner

## 1. Service catalogue

| Service | Type | Responsibility | Transaction boundary |
|---|---|---|---|
| AuthService | Application | Sign-in, refresh, logout, lockout | One transaction per credential change |
| UserService | Application | User create, update, deactivate | One transaction with audit |
| TenantContextService | Application | Company resolution, scope checks, platform switch | Read per request; switch is one audited transaction |
| FleetService | Application | Vehicles, drivers, documents, status | One transaction per write |
| EligibilityService | Domain and Application | Dhaka document gate | Read-only; snapshot is written by the caller |
| AssignmentService | Application | Assignment create, cancel, snapshot | One transaction: assignment, snapshot, audit |
| TripService | Application | Start, complete, cancel, state machine | One transaction: trip, snapshot, audit |
| MobileService | Application | Day payload, idempotency, replay, conflict | One transaction per write including idempotency |
| TemplateService | Application | Template store, approval, whitelist renderer | One transaction per write |
| RuleService | Application | Draft, validation, publish, conflict, disable | One transaction per write with conflict keys and audit |
| LetterService | Application | Evaluation, cool-down, render, letter | One transaction per issuance: letter, outbox, audit |
| OutboxService | Infrastructure | Claim, send, retry, dead-letter, resend | One transaction per claim and one per result |
| DryRunService | Application | Read-only evaluation and summary | Read-only; no business write |
| AuditService | Infrastructure | Append-only trail | Joins the caller's transaction |
| HealthService | API | Liveness and readiness | Read-only |

## 2. Orchestration

### 2.1 Sign-in

1. `AuthService` validates the email and password with Identity.
2. On failure, it increments the lockout counter and audits the failure.
3. On success, it issues the access token and a rotating refresh token.
4. It returns the role and the company for the console home.

### 2.2 Assignment

1. `TenantContextService` resolves the company and role.
2. `AssignmentService` validates the trip, driver and vehicle IDs in the
   company.
3. `EligibilityService` loads the three active documents and evaluates the
   planned start in Dhaka.
4. On failure, `AssignmentService` returns 409 and writes nothing.
5. On success, it writes the assignment, the snapshot and the audit row in one
   transaction.
6. It returns 201 with the snapshot.

### 2.3 Trip start

1. `MobileService` validates the version and the idempotency key.
2. It looks up the key for the company and actor.
3. If the key exists and the hash matches, it returns the stored response.
4. If the key exists and the hash differs, it returns 409.
5. If the key is new, `TripService` re-checks eligibility at the actual start.
6. On failure, it returns 409 and leaves the trip unchanged.
7. On success, it writes the trip transition, snapshot, idempotency record and
   audit in one transaction, then stores the response.

### 2.4 Rule publish

1. `RuleService` loads the draft in the caller's company.
2. It re-runs `ValidateAsync` for every field, template and placeholder.
3. It builds one conflict key per required language, English and Bangla.
4. It checks the active conflict keys and returns 409 with the existing rule if
   any key clashes.
5. It creates an immutable version and inserts the conflict keys.
6. It audits the publish and returns the version.

### 2.5 Letter evaluation and issue

1. `LetterService` selects subjects whose fire date has arrived in Dhaka.
2. It computes the working-day shift for a weekend fire date.
3. It checks the unique letter key for the episode.
4. It checks the cool-down keyed on driver, letter event and subject and records a suppression if needed.
5. It resolves the approved template in the driver's language.
6. It renders the subject and body with the whitelist renderer.
7. It writes the letter, the outbox rows and the audit row in one transaction.
8. The dispatcher sends later, outside the transaction.

### 2.6 Dry run

1. `DryRunService` loads the published rule.
2. It calls the same evaluation engine in read-only mode.
3. It builds the candidates, suppressions, counts and reasons.
4. It asserts that no business write occurred and returns the result.
5. It sends no email and creates no letter, outbox, suppression or attempt row.

### 2.7 Outbox dispatch

1. `OutboxService` claims a batch with a row lock and a status transition.
2. It calls `IEmailSender.SendAsync`.
3. On success, it marks the message sent.
4. On failure, it schedules the next attempt with backoff.
5. After the maximum, it marks dead-letter with the last error.
6. A resend adds a new attempt and returns the message to pending.

## 3. Service boundaries

| Boundary | Rule |
|---|---|
| API to Application | The API passes a validated request and the actor; it never passes a company from the body |
| Application to Domain | Domain methods are pure and have no infrastructure dependency |
| Application to Infrastructure | Interfaces for clock, email, storage and current actor |
| Infrastructure to Database | EF Core and parameterized SQL only |
| Letter to Outbox | The letter is committed with the outbox; sending is separate |
| Dry run to live | Same engine, different write policy |
| Console to API | The console displays decisions; it never recomputes them |

## 4. Failure handling

| Failure | Behaviour |
|---|---|
| Invalid credentials | 401, generic body, audited failure |
| Locked account | 401 or 423 with a generic lockout message, audited |
| Foreign record | 404, no existence leak |
| Invalid body | 422 with a field map |
| Expired document | 409 `DOCUMENT_EXPIRED` with document details, no write |
| Idempotency conflict | 409 `IDEMPOTENCY_CONFLICT`, no write |
| Rule conflict | 409 `RULE_CONFLICT` naming the existing rule |
| Template error | 422 at validation or a failed render with no letter |
| Mail failure | Retry, then dead-letter; the letter transaction is already committed |
| Audit failure | Roll back the business change |
| Database unavailable | Health readiness fails; requests return 503 or 500 with a correlation id |
| Unknown mobile version | 404, no fallback |

## 5. Concurrency

- Mutable aggregates carry `rowversion`; a stale write returns 409.
- The dispatcher claims with an update lock and a status transition.
- The idempotency unique index resolves a race between two retries; the loser
  replays the winner's response.
- The letter unique key resolves a race between two evaluations; the loser
  returns the existing letter or a suppression.
- The rule conflict key unique index resolves a race between two publishes.

## 6. Approval

| Gate | Approver | Date |
|---|---|---|
| Services | Fuad Hasan, under the initial standing instruction to run inception | 2026-12-11 |

BMAD agent: Winston
