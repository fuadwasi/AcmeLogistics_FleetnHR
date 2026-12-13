# Components

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Document:** Component definitions
**Version:** 1.0
**Date:** 2026-12-11
**Status:** Approved for design
**Owner:** Fuad Hasan, learner

## 1. Component catalogue

| Component | Layer | Purpose | Owns |
|---|---|---|---|
| Identity and Access | API and Application | Sign-in, tokens, lockout, users, roles, policies | FR-AUTH, FR-SCP |
| Tenant Context | Application and Infrastructure | Resolve company from token, query filter, RLS session, platform switch | FR-TEN |
| Audit | Infrastructure | Append-only change history in the same transaction | FR-AUD |
| Fleet | Application | Vehicles, drivers, documents and status | FR-FLT |
| Eligibility | Domain and Application | Dhaka-time document gate for assignment and start | FR-ELG |
| Dispatch | Application | Assignments, trips, cancellation, state machine | FR-ASG |
| Mobile Gateway | API | Versioned driver routes, idempotency, one-call day | FR-MOB |
| Templates | Application | Plain-text templates, approval, whitelist renderer | FR-TPL |
| Rules | Application | Draft, validate, publish, version, disable, conflict | FR-RUL |
| Letters | Application | Fire date, cool-down, episode, letter record | FR-LTR |
| Outbox | Infrastructure | Queue, claim, send, retry, dead-letter, resend | FR-LTR |
| Dry Run | Application | Read-only evaluation over the live engine | FR-DRY |
| Console | Angular | Ten screens, guard, menu, token refresh | FR-CON |
| Platform | API | Health, configuration, correlation, problem details | FR-API, FR-OPS |

## 2. Component responsibilities

### 2.1 Identity and Access

- Authenticate email and password through Identity.
- Issue a 15-minute access token and a 7-day rotating refresh token.
- Revoke a refresh token on logout.
- Lock an account after five failures for 15 minutes and audit it.
- Enforce fixed roles and server-side policies.
- Manage users inside a company; deactivate, never delete.
- Never expose whether an email exists on a failed sign-in.

### 2.2 Tenant Context

- Read the company claim from the validated token.
- Reject a missing or foreign company claim.
- Set the EF Core query filter and the SQL Server `SESSION_CONTEXT`.
- Ignore company values in bodies, queries and routes for scoping.
- Provide an explicit, audited platform-administrator switch.
- Scope background jobs to one company.

### 2.3 Audit

- Write one row per material change in the same transaction.
- Store actor, company, entity, entity id, action, before, after, UTC instant and
  correlation id.
- Deny update and delete to the application role.
- Provide a paged, company-scoped query.
- Never log passwords, tokens or full email bodies.

### 2.4 Fleet

- Create, read, update and page vehicles and drivers.
- Enforce unique registration and employee code per company.
- Store English and Bangla names and a preferred language.
- Record licence, registration and insurance with issue and expiry.
- Enforce one active document per owner and type.
- Supersede a renewed document and keep history.
- Compute status as valid, expiring, expired or missing in Dhaka.

### 2.5 Eligibility

- Load the active licence, registration and insurance for a driver and vehicle.
- Convert the action instant to Asia/Dhaka.
- Treat today's expiry as valid through the end of the Dhaka day.
- Treat a missing or unparseable expiry, or an expiry not after the issue date, as invalid; a future expiry is valid.
- Return a decision with a document list, status, expiry and checked instant.
- Produce a stable snapshot for the assignment.
- Return a 409 contract with code `DOCUMENT_EXPIRED` and the failing document.
- Never allow an override.

### 2.6 Dispatch

- Create an assignment for one trip, driver and vehicle in one company.
- Refuse an assignment when eligibility fails and write nothing.
- Store the eligibility snapshot.
- Enforce one active assignment per trip.
- Move a trip through planned, assigned, in progress, completed and cancelled.
- Refuse an invalid transition with 409.
- Cancel with audit and without deleting history.
- Re-check eligibility at trip start.

### 2.7 Mobile Gateway

- Expose `/api/mobile/v1` only; unknown versions return 404.
- Require `Idempotency-Key` on every write.
- Store key, request hash and response per company and actor.
- Replay the stored response for the same key and body.
- Return 409 for the same key with a different body.
- Return 400 naming the header when the key is missing.
- Return the driver's day in one call.
- Filter every read and write to the driver's own records.

### 2.8 Templates

- Store plain text with code, language, version, subject and body.
- Require approval before use.
- Validate placeholders against a per-event whitelist.
- Fail an unknown placeholder and name it.
- Substitute looked-up values only; never evaluate code.
- Fail a render when a required value is missing.
- Preserve markup as text and encode it in HTML.
- Round-trip Bangla as UTF-8.

### 2.9 Rules

- Store a rule as data with event, document type, direction, offset, template
  code, cool-down, recipients and a fixed driver-preferred language policy; every
  rule requires English and Bangla templates.
- Save and edit a draft.
- Validate all errors at once.
- Publish with HR role, re-validation and conflict detection.
- Reserve a per-language conflict key.
- Refuse a clash with 409 naming the existing rule.
- Create an immutable version; never edit a published rule.
- Disable with a reason and audit it.

### 2.10 Letters

- Compute the exact fire date in Dhaka.
- Select subjects whose fire date has arrived and have no letter for the
  episode.
- Apply the cool-down and record a suppression with a reason and lift date.
- Render in the driver's preferred language.
- Store the immutable letter before send.
- Store the template version and data snapshot.
- Never change a letter after issue.

### 2.11 Outbox

- Write the outbox row in the same transaction as the letter.
- Store recipient, subject and body in full.
- Claim a batch with row locks.
- Send through the SMTP adapter.
- Retry at 1, 5, 15 and 60 minutes and then 6 hours.
- Dead-letter after the configured maximum.
- Expose the last error and allow a resend.
- Be safe on more than one instance.

### 2.12 Dry Run

- Use the same evaluation engine as the live path.
- Accept a date range and optional driver or vehicle.
- Return would-send, language, reason, template, fire date, suppression reason
  and lift date.
- Return plain-language counts.
- Write no letter, outbox, suppression or delivery-attempt row.
- Send no email.

### 2.13 Console

- Ten routed screens with a role-aware home.
- Token refresh interceptor and route guard.
- Role-based menu.
- Inline refusal and dry-run results.
- Bangla rendering and keyboard reachability.
- No business rule; display the API decision.

### 2.14 Platform

- RFC 9457 problem details with a stable code and correlation id.
- Paging with a maximum of 100.
- Swagger with examples and a committed OpenAPI file.
- Health endpoints.
- Structured logs with no secrets.
- CORS allowlist and security headers.

## 3. Interfaces

| Interface | Direction | Contract |
|---|---|---|
| Console to API | HTTPS JSON | `/api/v1`, bearer token, problem details, paging |
| Phone to API | HTTPS JSON | `/api/mobile/v1`, bearer token, `Idempotency-Key`, one-call day |
| API to SQL Server | EF Core | Parameterized queries, migrations, RLS session context |
| API to SMTP | Application interface | `IEmailSender.SendAsync(message)`; fake in tests |
| Evaluator to letters | In-process | Shared evaluation engine; read-only mode for dry run |
| Dispatcher to outbox | In-process hosted service | Claim, send, retry, dead-letter |
| Audit to database | EF Core interceptor and explicit calls | Insert-only, same transaction |

## 4. Component rules

1. A controller never computes eligibility, conflict or cool-down.
2. A domain method never knows about HTTP, SQL, SMTP or the console.
3. A company value from a request is never used for scoping.
4. A published rule and an issued letter are immutable.
5. A template is text; no component evaluates it.
6. A mobile write is idempotent before it is anything else.
7. A dry run uses the live engine and a read-only context.
8. A failure in mail does not fail the letter transaction.
9. An audit failure rolls back the business change.
10. A Bangla string is never transliterated or downcast.

## 5. Approval

| Gate | Approver | Date |
|---|---|---|
| Components | Fuad Hasan, under the initial standing instruction to run inception | 2026-12-11 |

BMAD agent: Winston
