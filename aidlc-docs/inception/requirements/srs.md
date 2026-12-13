# Software Requirements Specification

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Document:** Software Requirements Specification
**Version:** 1.1
**Date:** 2026-12-13
**Status:** Approved for design
**Owner:** Fuad Hasan, learner
**Baseline:** `docs/hr-question-paper-project-3.md` and `docs/project-3-scope-decisions.md`

## 1. Purpose and scope

This specification states the functional and non-functional requirements, the
interfaces, the data rules and the decisions that the build must satisfy. It is
the authoritative answer to the three questions the brief leaves open:

1. What "expires today" means.
2. How a rule is written, validated and kept from clashing with another.
3. How long the cool-down is and what counts as the same letter.

It also fixes the supporting decisions that the assessment hard constraints
require: Friday and Saturday weekend, Dhaka time, own-record 404, Bangla and
English, UTC storage, paging, error codes, hashed passwords, server-side roles
and the technology stack.

The system is a REST API with a SQL Server database, a versioned mobile API and
a small Angular console. It is not a mobile app.

## 2. Definitions

| Term | Meaning |
|---|---|
| Company or tenant | One client company. The tenant is resolved from the access token. |
| Own record | A record the caller is allowed to see: a driver's own trip or letter; a staff user's own company record. |
| Dhaka | Asia/Dhaka, UTC+06:00, with no daylight saving. |
| Business date | A calendar date in Dhaka, formatted `yyyy-MM-dd`. |
| Working day | Sunday to Thursday. Friday and Saturday are the weekend. |
| Instant | A point in time stored in UTC and displayed in Dhaka. |
| Expiry date | The last Dhaka day on which a document is valid. |
| Invalid document | A document with a missing or unparseable expiry, an expiry not after its issue date, or an issue date in the future. A future expiry is valid. |
| Subject reference | The stable business key of the thing a letter is about: `DocumentType:DocumentNumber:IssueDate` for a licence, registration or insurance episode, and the warning episode id for a warning. It is never the database row id. |
| Rule lineage | The stable key shared by every version of one logical rule. |
| Episode | One driver, one rule lineage and one subject reference. The exact-rule unique key allows one letter per episode. |
| Exact-rule unique key | Company, driver, rule lineage and subject reference. It is the primary duplicate guard and a unique index. |
| Cool-down key | Company, driver, letter event and subject reference. It ignores rule lineage and rule version, so a republished rule does not reset the clock. It is the second duplicate guard. |
| Same letter | One company, one driver, one letter event and one subject reference, regardless of rule lineage, template wording or rule version. The cool-down is keyed on this. |
| Cool-down | The minimum interval in which a second letter for the same cool-down key is suppressed. The default is 30 days and a rule may set 1 to 365. |
| Fire date | The Dhaka date on which a rule becomes due for a subject: expiry date plus or minus the offset. |
| Idempotency key | A client-supplied key that makes a mobile write safe to retry. |

## 3. System context and interfaces

### 3.1 Components

| Component | Responsibility |
|---|---|
| Angular console | Ten screens; displays API decisions; holds no business rule |
| API | Authentication, fleet, eligibility, assignment, mobile, rules, letters, dry run, audit |
| Background rule evaluator | Daily Dhaka evaluation per tenant; idempotent and catch-up safe |
| Outbox dispatcher | Claims, sends, retries and dead-letters letter email |
| SQL Server 2022 | Shared schema with `TenantId`, query filters and row-level security |
| SMTP adapter | Interface with a real relay in deployment and a fake or capture server in tests |

### 3.2 API conventions

| Convention | Rule |
|---|---|
| Base paths | `/api/v1` for the console and administration; `/api/mobile/v1` for drivers |
| Content type | `application/json`; UTF-8 |
| Naming | camelCase JSON; PascalCase C# types |
| Authentication | Bearer JWT access token; refresh token rotation |
| Correlation | `X-Correlation-Id` accepted or generated, echoed and logged |
| Idempotency | `Idempotency-Key` required on every mobile write, 8 to 128 characters |
| Paging | `page` default 1; `pageSize` default 20, maximum 100; `sort` from an allowlist; `filter` |
| Business dates | `yyyy-MM-dd` in Dhaka |
| Instants | ISO 8601 UTC in the main field; a Dhaka display field at +06:00 |
| Errors | RFC 9457 problem details with a stable `code`; no stack trace |
| Versioning | URL segment; additive change inside a major version; unknown version returns 404 |
| Documentation | Swagger at `/swagger` with request and response examples; committed `docs/api/openapi.yaml` |

### 3.3 Error contract

| Status | Stable code examples | When |
|---|---|---|
| 400 | `IDEMPOTENCY_KEY_REQUIRED`, `MALFORMED_REQUEST` | Missing or malformed required header or unparseable body |
| 401 | `UNAUTHENTICATED`, `TOKEN_EXPIRED` | No token, invalid signature, expired access token or revoked refresh token |
| 403 | `FORBIDDEN_ROLE`, `TENANT_SWITCH_REQUIRED` | Authenticated caller lacks the role or has not switched company explicitly |
| 404 | `NOT_FOUND` | Unknown route, unknown mobile version, or a record outside the caller's company or own-record scope |
| 409 | `DOCUMENT_EXPIRED`, `IDEMPOTENCY_CONFLICT`, `RULE_CONFLICT`, `INVALID_TRANSITION`, `DUPLICATE_EMAIL`, `DUPLICATE_REGISTRATION`, `DUPLICATE_TENANT_CODE`, `SELF_DEACTIVATION_FORBIDDEN`, `LAST_COMPANY_ADMIN` | A business conflict with a stable explanation |
| 422 | `VALIDATION_FAILED` | Body or query validation failed; the body names each field and the reason |
| 429 | `RATE_LIMITED` | Login, refresh or letter-triggering rate limit |
| 500 | `INTERNAL_ERROR` | Unexpected failure; generic body, correlation id only |

A problem body has this shape:

```json
{
  "type": "https://acme-logistics.example/problems/document-expired",
  "title": "Document expired",
  "status": 409,
  "code": "DOCUMENT_EXPIRED",
  "detail": "The vehicle insurance expired on 2026-12-10 in Dhaka. The assignment was checked at 2026-12-11T12:00:00Z.",
  "instance": "/api/v1/assignments",
  "correlationId": "8f14e45f-ea0d-4f5b-9c2a-1d2e3f4a5b6c",
  "document": {
    "type": "insurance",
    "id": "0f5b2c1e-6a7d-4c8e-9f10-112233445566",
    "expiryDate": "2026-12-10",
    "checkedAtDhaka": "2026-12-11T18:00:00+06:00"
  }
}
```

A validation body names the fields:

```json
{
  "type": "https://acme-logistics.example/problems/validation-failed",
  "title": "Validation failed",
  "status": 422,
  "code": "VALIDATION_FAILED",
  "correlationId": "1c2d3e4f-5a6b-7c8d-9e0f-102132435465",
  "errors": {
    "expiryDate": "Expiry must be after the issue date.",
    "preferredLanguage": "Use bn or en."
  }
}
```

### 3.4 Endpoint catalogue

| Method | Path | Role | Success | Main errors |
|---|---|---|---|---|
| POST | `/api/v1/auth/login` | Public | 200 tokens | 401, 423, 429 |
| POST | `/api/v1/auth/refresh` | Refresh token | 200 rotated tokens | 401 |
| POST | `/api/v1/auth/logout` | Authenticated | 204 | 401 |
| GET | `/api/v1/tenants` | Platform admin | 200 paged | 401, 403 |
| POST | `/api/v1/tenants` | Platform admin | 201 | 401, 403, 409, 422 |
| GET | `/api/v1/users` | Company admin, platform admin | 200 paged | 401, 403 |
| POST | `/api/v1/users` | Company admin, platform admin | 201 | 401, 403, 409, 422 |
| GET | `/api/v1/users/{id}` | Company admin, platform admin | 200 | 401, 403, 404 |
| PUT | `/api/v1/users/{id}` | Company admin, platform admin | 200 | 401, 403, 404, 422 |
| DELETE | `/api/v1/users/{id}` | Company admin, platform admin | 204 deactivated | 401, 403, 404, 409 |
| GET | `/api/v1/vehicles` | Fleet manager, HR read | 200 paged | 401, 403 |
| POST | `/api/v1/vehicles` | Fleet manager | 201 | 401, 403, 409, 422 |
| GET | `/api/v1/vehicles/{id}` | Fleet manager, HR read | 200 | 401, 403, 404 |
| PUT | `/api/v1/vehicles/{id}` | Fleet manager | 200 | 401, 403, 404, 409, 422 |
| GET | `/api/v1/drivers` | Fleet manager, HR | 200 paged | 401, 403 |
| POST | `/api/v1/drivers` | Fleet manager | 201 | 401, 403, 409, 422 |
| GET | `/api/v1/drivers/{id}` | Fleet manager, HR | 200 | 401, 403, 404 |
| PUT | `/api/v1/drivers/{id}` | Fleet manager | 200 | 401, 403, 404, 409, 422 |
| GET | `/api/v1/documents` | Fleet manager, HR read | 200 paged | 401, 403 |
| POST | `/api/v1/documents` | Fleet manager | 201 | 401, 403, 404, 409, 422 |
| GET | `/api/v1/documents/{id}` | Fleet manager, HR read | 200 | 401, 403, 404 |
| GET | `/api/v1/eligibility` | Fleet manager, HR read | 200 decision | 401, 403, 404, 422 |
| GET | `/api/v1/assignments` | Fleet manager | 200 paged | 401, 403 |
| POST | `/api/v1/assignments` | Fleet manager | 201 | 401, 403, 404, 409, 422 |
| DELETE | `/api/v1/assignments/{id}` | Fleet manager | 204 | 401, 403, 404, 409 |
| GET | `/api/v1/trips` | Fleet manager | 200 paged | 401, 403 |
| GET | `/api/v1/templates` | HR officer | 200 paged | 401, 403 |
| POST | `/api/v1/templates` | HR officer | 201 | 401, 403, 409, 422 |
| POST | `/api/v1/templates/{id}/approve` | HR officer | 200 | 401, 403, 404, 409 |
| GET | `/api/v1/rules` | HR officer | 200 paged | 401, 403 |
| POST | `/api/v1/rules` | HR officer | 201 draft | 401, 403, 409, 422 |
| GET | `/api/v1/rules/{id}` | HR officer | 200 | 401, 403, 404 |
| PUT | `/api/v1/rules/{id}` | HR officer | 200 draft | 401, 403, 404, 409, 422 |
| POST | `/api/v1/rules/{id}/validate` | HR officer | 200 all errors | 401, 403, 404 |
| POST | `/api/v1/rules/{id}/publish` | HR officer | 201 version | 401, 403, 404, 409, 422 |
| POST | `/api/v1/rules/{id}/disable` | HR officer | 200 | 401, 403, 404, 409 |
| POST | `/api/v1/rules/{id}/dry-run` | HR officer | 200 preview | 401, 403, 404, 422 |
| GET | `/api/v1/letters` | HR officer | 200 paged | 401, 403 |
| GET | `/api/v1/letters/{id}` | HR officer | 200 | 401, 403, 404 |
| POST | `/api/v1/letters/{id}/resend` | HR officer | 202 | 401, 403, 404, 409 |
| GET | `/api/v1/audit` | Company admin, platform admin | 200 paged | 401, 403 |
| GET | `/api/mobile/v1/me/day` | Driver | 200 one-screen payload | 401, 403 |
| GET | `/api/mobile/v1/me/letters` | Driver | 200 paged own letters | 401, 403 |
| GET | `/api/mobile/v1/me/letters/{id}` | Driver | 200 own letter | 401, 403, 404 |
| POST | `/api/mobile/v1/trips/{id}/start` | Driver | 200 trip | 400, 401, 403, 404, 409 |
| POST | `/api/mobile/v1/trips/{id}/complete` | Driver | 200 trip | 400, 401, 403, 404, 409 |
| GET | `/health/live` | Public | 200 | 503 |
| GET | `/health/ready` | Public | 200 | 503 |

An unknown `/api/mobile/v{n}` segment where n is not 1 returns 404. A deprecated
version remains routable for one release and returns `Deprecation` and `Sunset`
headers.

Tenant creation and listing are platform-admin only and audited. Company creation
has no console screen; the platform administrator uses Swagger or the API, then
lands on Dashboard.

### 3.5 Mobile request examples

Start a trip:

```http
POST /api/mobile/v1/trips/5f0c2a6e-3b7d-4c1a-9e8f-0a1b2c3d4e5f/start
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
Idempotency-Key: 4b1d9c7e-2a3f-4e5d-8c6b-7a8f9e0d1c2b
Content-Type: application/json

{
  "clientRecordedAt": "2026-12-11T18:00:00+06:00"
}
```

A replay with the same key and body returns the stored status and body. The same
key with a different `clientRecordedAt` returns 409 `IDEMPOTENCY_CONFLICT`.

The day payload:

```json
{
  "driver": {
    "id": "2a1b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
    "nameEn": "Karim Ahmed",
    "nameBn": "করিম আহমেদ",
    "preferredLanguage": "bn"
  },
  "dhakaDate": "2026-12-11",
  "assignment": {
    "id": "7a8b9c0d-1e2f-4a3b-9c4d-5e6f7a8b9c0d",
    "tripId": "5f0c2a6e-3b7d-4c1a-9e8f-0a1b2c3d4e5f",
    "vehicle": { "registration": "DHAKA-TRUCK-17" },
    "plannedStartDhaka": "2026-12-11T19:00:00+06:00",
    "status": "assigned"
  },
  "documents": [
    { "type": "licence", "status": "valid", "expiryDate": "2027-03-31" },
    { "type": "insurance", "status": "expiring", "expiryDate": "2026-12-20" }
  ],
  "warnings": [
    { "code": "DOCUMENT_EXPIRING", "messageBn": "বীমা ৯ দিনে শেষ হবে", "messageEn": "Insurance expires in 9 days" }
  ]
}
```

### 3.6 Interface obligations

| Interface | Direction | Contract | Failure and limit | Verification |
|---|---|---|---|---|
| Console to API | Browser to `/api/v1` | HTTPS JSON; bearer access token; one interceptor refreshes once on 401; problem details rendered as received; no business rule in the client | 401 clears the session and returns to sign-in; 403 shows a role message; 404 shows not found; 409 shows the refusal inline | Playwright and API contract tests |
| Mobile to API | Driver phone to `/api/mobile/v1` | `Idempotency-Key` of 8 to 128 characters on every write; additive change inside v1; unknown version 404; one-call day payload | 400 for a missing key; replay for the same key and body; 409 for a different body; 404 for a foreign record | API and integration tests |
| API to SQL Server | API to database | EF Core; versioned migrations; query filters and row-level security; UTC `datetime2(3)`; one transaction per change with its audit row | A migration applies to an empty and an existing database; a failed transaction rolls back the change and its audit | Integration tests against real SQL Server |
| API to SMTP | API to mail relay | Outbox row written with the letter; relay in deployment; capture server in tests; backoff 1, 5, 15 and 60 minutes then 6 hours; 5 attempts by default | A failure retries, then dead-letters visibly; resend is allowed; no letter is lost | Integration tests |
| API to health and OpenAPI | API to operator and assessor | `/health/live`, `/health/ready`, `/swagger`, committed `docs/api/openapi.yaml` with examples | Readiness fails when the database is unavailable; the contract matches every route | Contract test and health check |
| Assessor to Swagger | Assessor to API | Seeded data and examples for every graded behaviour | A grader can call each behaviour without a terminal | Acceptance walkthrough |

## 4. Decisions

### Decision summary

| ID | Topic | Choice | Reason |
|---|---|---|---|
| D-01 | What "expires today" means | Valid through 23:59:59.999 Dhaka on the expiry date and expired at the next Dhaka midnight. A future expiry is valid. Invalid means a missing or unparseable expiry, an expiry not after the issue date, or a future issue date, and invalid blocks. A bad date is rejected at write and fails closed at eligibility | Matches the paper wording; a future expiry is valid, and an unknown or impossible date fails closed |
| D-02 | Rule authoring, validation and conflict | Versioned data, validate-all-errors, approved English and Bangla templates for every rule, a conflict key reserved for both English and Bangla, warning rules with document type None, and an immutable published version. English-only and Bangla-only rules are out of scope in v1 | Catches the doubled-letter defect and guarantees a Bangla reader is never sent English |
| D-03 | Cool-down and same letter | 30 days default, 1 to 365; same driver, letter event and subject reference across rule versions; the subject reference is DocumentType:DocumentNumber:IssueDate, not a row id; the exact-rule unique key is the primary duplicate guard | Absorbs retries and re-publication while allowing a genuine renewal to issue immediately |
| D-04 | Fire date, catch-up and weekend | Exact fire date, catch-up once, Friday and Saturday shift to Sunday | Predictable letters, no burst, no rest-day dispatch |
| D-05 | Mobile versioning | URL segment at `/api/mobile/v1`; unknown version 404 | Visible in Swagger and routable without content negotiation |
| D-06 | Idempotency | Mandatory key; store hash and response; replay or 409; records retained 24 hours | A dropped response must not become a second trip |
| D-07 | Tenancy and own-record scope | Company from token; foreign or out-of-scope record 404 | Prevents the standard multi-tenant breach and avoids existence leaks |
| D-08 | Language and search | Driver's preferred language; English and Bangla names and search | No silent fallback to English for a Bangla reader |
| D-09 | Delivery retry | Outbox, backoff 1, 5, 15, 60 minutes and 6 hours; dead-letter after 5 | Clears a transient outage and surfaces a permanent failure |
| D-10 | Authentication | Identity adaptive hashing, 15-minute access, 7-day rotating refresh, lockout | Short sessions and no hand-rolled hashing |
| D-11 | Stack and database | ASP.NET Core .NET 10, EF Core, SQL Server 2022, Angular, Playwright | Matches the starter and gives filtered indexes, RLS and migrations |
| D-12 | Letter output | Rendered body plus print HTML; no PDF | The brief grades content and language, not file format |
| D-13 | Friday and Saturday weekend | Weekend for working-day deadlines and letter dispatch; trips may still operate | Meets the hard constraint without blocking legitimate Saturday work |
| D-14 | Dry run | Same engine, read-only, zero business writes | A separate preview would drift and give false confidence |
| D-15 | Template safety | Plain text, whitelist substitution, no evaluator, HTML encode | Removes server-side template injection |
| D-16 | API, paging and time | Problem details, 422 field map, page cap 100, UTC storage, Dhaka display | A phone can show errors and the six-hour boundary error disappears |

### D-01 What "expires today" means

**Choice.** A document whose expiry date is 11 December 2026 is valid for the
whole of 11 December in Asia/Dhaka, through 23:59:59.999 +06:00. It is expired
from 00:00 +06:00 on 12 December. Eligibility is evaluated at the action instant:
the planned start for an assignment and the actual start for a trip. A future
expiry is valid and expected. A missing or unparseable expiry, an expiry that is
not after the issue date, or an issue date in the future is invalid, and invalid
blocks. A document with an invalid date is rejected at write with 422 and never
persists; eligibility still fails closed for any legacy row.

**Reason.** A depot reads "expires on the 11th" as "legal on the 11th". Blocking
at 00:00 on the 11th strands a truck that is insured for the whole day and
teaches dispatchers to distrust the system. Midnight-to-midnight matches the
paper wording and removes a partial-day ambiguity. Treating an unknown date as
invalid is the only safe failure, because the alternative is to guess a legal
date. Rejecting a bad date at write keeps the error with the person who can fix
it, while failing closed at eligibility protects the legacy rows.

**Consequence.** A trip that crosses midnight is re-checked at start. Tests sit
on both sides of Dhaka midnight and on the equivalent UTC instant. A future
expiry never blocks, and the write path rejects the three invalid cases.

### D-02 How a rule is written, validated and kept from clashing

**Choice.** A rule is a versioned data row authored in the console or by API. It
carries name, event, document type, direction, offset, template code, cool-down,
recipient roles, a fixed driver-preferred language policy and enabled flag.

Saving creates or edits a draft. Validation is a separate call that returns every
error at once: required fields, offset 0 to 180 days, cool-down 1 to 365 days,
approved English and Bangla templates in the family, placeholders on the
per-event whitelist, and known recipient roles. Publishing requires the HR officer
role, re-runs validation, runs conflict detection and creates an immutable
version. Every rule is driver-language, so both language templates are required;
there is no English-only or Bangla-only rule in v1. A warning rule uses document
type None so the conflict key has no null.

The conflict key is company, event, document type, template code and language,
reserved for both English and Bangla. Every published rule therefore reserves
both keys. The second rule cannot publish, and the response names the existing
rule. A change publishes version n+1; the earlier version remains readable.
Disable requires a reason and is audited.

**Reason.** The observed defect is a doubled letter produced either by two rules
firing on the same event with the same template or by one rule edited in place
so nobody can reconstruct what was sent. The per-language conflict key catches
the first; immutability plus versioning catches the second; the bilingual publish
check prevents an English-only letter from reaching a Bangla reader.
Re-validating at publish matters because a template can be unapproved between save
and publish.

**Consequence.** HR cannot repair a published rule in place; they publish a new
version, which is what an auditor wants. One template family per event and
language becomes canonical, and a single-language rule cannot exist in v1.

### D-03 Cool-down length and what counts as the same letter

**Choice.** The default cool-down is 30 days, configurable per rule from 1 to
365. "The same letter" means the same driver, the same letter event and the same
subject reference, regardless of rule lineage, template wording or rule version.
The subject reference is the stable business key `DocumentType:DocumentNumber:IssueDate`
for an expiry letter, and the warning episode id for a warning. It is not the
database row id, so a corrected re-record of the same document keeps the same
reference, while a genuine renewal with a new issue date or number creates a new
reference and may issue immediately. A retry, a re-evaluation or a new rule
version does not create a new reference.

The exact-rule unique key is company, driver, rule lineage and subject reference.
It is the primary duplicate guard. The cool-down key is company, driver, letter
event and subject reference; it ignores rule lineage and rule version and is the
second guard.

**Reason.** Thirty days matches the monthly review cycle, absorbs a retry storm
and a daily evaluation, and still allows a fresh warning on a renewed document
or a new violation. Keying on the stable document reference rather than the driver
is what makes a renewal produce a letter without weakening duplicate protection;
keying the cool-down on the event rather than the rule lineage stops a
republished rule from re-sending the same episode.

**Consequence.** The dry run shows the lift date for a suppressed letter, because
a suppression is otherwise invisible. Rewording a template or publishing a new
rule version does not reset the clock; a rewording is not a new event. A genuinely
different letter for the same event and subject needs a different event type or a
wait beyond the cool-down.

### D-04 Exact fire date, catch-up and the weekend

**Choice.** A rule fires at an exact fire date per subject. For `before` and
`offsetDays = 14`, the fire date is the expiry date minus 14 days in Dhaka. For
`after`, it is the expiry date plus the offset. The rule fires when the fire date
has arrived and no letter exists for the driver, rule lineage and subject
reference. It then stops for that episode. A missed day is caught up once on the
next run. If the fire date is Friday or Saturday, dispatch moves to the next
working day, Sunday, and the one-letter guarantee still holds.

**Reason.** A predictable date lets HR say "the letter goes out on 17 January"
and lets the dry run show one row per subject rather than fourteen. "Fire date
has arrived" means a missed job does not lose the letter. The weekend shift
matches the stated Friday and Saturday weekend without sending on a rest day.

**Consequence.** The evaluation query selects subjects whose fire date is on or
before today and which have no letter for the episode. The catch-up runs once
because the unique letter key is checked first. Two reminders require two rules
that differ under the conflict key; the same template at two offsets is a
conflict by design.

### D-05 Mobile API versioning

**Choice.** URL-segment versioning at `/api/mobile/v1`. Inside a major version,
change is additive only. A breaking change gets a new segment; the old segment
stays for one release with `Deprecation` and `Sunset` headers. An unknown segment
returns 404.

**Reason.** A phone in the field updates on its own schedule. Segment versioning
is visible in Swagger, trivially routable and needs no content negotiation.

### D-06 Idempotency

**Choice.** Every mobile write requires an `Idempotency-Key` of 8 to 128
characters. The server stores key, request hash, response status and response
body per company and actor. The same key and body replays the stored response;
the same key with a different body returns 409 `IDEMPOTENCY_CONFLICT`. A missing
key returns 400 naming the header. Records are retained for at least 24 hours.

**Reason.** A dropped response is indistinguishable from a failed request.
Replay is the only behaviour that gives the driver a correct screen and the
ledger one trip. Storing the response, not just the key, means the retry sees the
same body.

### D-07 Tenant resolution, own-record scope and 404

**Choice.** The company comes from the access token. A body, query or route value
that names a company is ignored for scoping. A foreign identifier returns 404,
never 403. A driver sees only their own trips and letters; company staff see only
their own company; a platform administrator reads another company only after an
explicit audited tenant switch.

**Reason.** Trusting a request parameter is the standard multi-tenant breach.
404 rather than 403 avoids confirming that another company's record exists.
Own-record scope is the same idea one level down: a driver has no business
knowing that another driver's trip id exists.

### D-08 Language selection and bilingual search

**Choice.** A letter renders in the driver's preferred language. If that
language's template is missing or unapproved, the rule cannot publish; there is
no silent fallback at send time. Driver names are stored in English and Bangla.
Search matches either script. Bangla is stored as Unicode and round-trips as
UTF-8 without transliteration.

**Reason.** A silent fallback produces an English letter for a Bangla reader,
which is the failure the brief describes. Failing at publish puts the problem in
front of HR while it is cheap to fix. Bilingual names and search are a hard
assessment constraint, not a nice-to-have.

### D-09 Delivery retry

**Choice.** Exponential backoff at 1, 5, 15 and 60 minutes and then 6 hours,
maximum 5 attempts by default and configurable. After the maximum the message is
dead-lettered, visible with its last error, and resendable. The outbox row is
written in the same transaction as the letter.

**Reason.** A transient SMTP outage clears within an hour; a permanent one should
surface quickly rather than retry for a day. Five attempts covers the realistic
transient window without hiding a misconfiguration.

### D-10 Authentication and session management

**Choice.** ASP.NET Core Identity for credential storage and adaptive hashing;
JWT access tokens of 15 minutes; refresh tokens of 7 days with rotation and
revocation; lockout after 5 failures for 15 minutes. MFA is not enabled at
launch; the design leaves an extension point. The password policy is at least 8
characters with a breached-password check on creation. A user cannot deactivate
their own account, and every company keeps at least one active company
administrator.

**Reason.** Short access tokens bound the damage of a lost phone; rotation makes
a stolen refresh token detectable; Identity removes hand-rolled hashing. The
brief and the high-level document put MFA out of scope for launch, so it is not a
gate. The two guards keep a company from locking itself out of administration.

### D-11 Stack and database

**Choice.** ASP.NET Core on .NET 10, Entity Framework Core, SQL Server 2022,
Angular with standalone components, Playwright for UI tests, Docker Compose for
local SQL Server, and a Dockerfile with a `.dockerignore` for the API and the
console.

| Option | Fit | Why not chosen |
|---|---|---|
| SQL Server 2022 | Chosen | Filtered unique indexes express the partial conflict and one-letter keys; row-level security gives a second tenant layer; EF Core migrations and query filters fit; the starter and assessment environment already provide it; the container image runs in Docker Compose |
| PostgreSQL | Strong alternative | Partial unique indexes and row-level security exist, but the starter and the assessment environment are already SQL Server based, and switching would add a migration and tooling cost for no graded benefit |
| SQLite | Local only | No row-level security, weak multi-writer concurrency, and no server-side filtered index or RLS story that matches the tenancy and duplicate guards |

**Reason.** The high-level document already commits to this stack. The assessment
expects containers and a `.dockerignore`. EF Core plus SQL Server gives
migrations, filtered unique indexes, row-level security and query filters in one
place. SQL Server is preferred over PostgreSQL here because the assessment
environment and the starter already provide it, and because its filtered indexes
express the rule conflict key and the one-letter key directly. A relational
engine is the right choice because tenancy, the exact-rule uniqueness, the
cool-down suppression and the conflict reservation are all set operations that a
document store would have to reimplement.

**Costs and mitigations.** A SQL Server container needs roughly 2 GB of memory,
production use carries licensing cost, the platform has Windows-oriented tooling,
and the default collation can surprise a Bangla sort. Docker Compose keeps
development and CI consistent; EF Core keeps the provider replaceable behind
migrations; an explicit Unicode collation and a seed sort test cover Bangla; a
Linux container in deployment avoids a Windows dependency. None of these costs
touches a graded behaviour, and each has a named mitigation.

**Migration strategy.** Every schema change is a versioned EF Core migration.
Migrations apply to an empty and an existing database. The seed is idempotent
and runs on startup in development and through an explicit command in
deployment. The ERD must match the migrations table by table.

### D-12 Letter output

**Choice.** A letter stores a rendered subject and body plus a print-friendly
HTML view. No PDF is generated in this release.

**Reason.** The brief grades the letter's language and content, not its file
format. PDF adds a font-embedding dependency that consumes time better spent on
the graded six.

### D-13 Friday and Saturday weekend

**Choice.** Friday and Saturday are the weekend. Sunday to Thursday are working
days. Dates and deadlines are judged in Dhaka. Letter fire dates that land on the
weekend dispatch on the next working day. Trips may still be planned and operated
on any calendar day; the weekend affects working-day deadlines and letter
dispatch, not the right to drive.

**Reason.** This is an explicit assessment constraint. Separating operating days
from working-day deadlines avoids blocking a legitimate Saturday delivery while
keeping HR deadlines correct.

### D-14 Dry run

**Choice.** A dry run uses the same evaluation engine as the live path, accepts a
date range and an optional driver or vehicle, and returns would-send, language,
reason, template, fire date, suppression reason and lift date. It reports counts
of would-send, suppressed and skipped. It writes no letter, outbox, suppression or
delivery-attempt row and sends no email.

**Reason.** A separate preview implementation drifts from the live path and
produces false confidence. Reusing the engine and forbidding business writes is
the only way to make the preview trustworthy.

### D-15 Template safety

**Choice.** Templates are plain text. Placeholders use double braces and a
per-event whitelist. Rendering only substitutes looked-up values. Nothing is
evaluated, compiled, interpreted or loaded. An unknown placeholder fails
validation; a missing value fails the render. Markup in a template is preserved
as text and encoded in any HTML view.

**Reason.** A rule author is a trusted employee but not a developer, and a
template is data that can be edited without a release. The safe assumption is
that template content is untrusted text. A whitelist renderer removes the entire
class of server-side template injection.

### D-16 API, paging and time conventions

**Choice.** RFC 9457 problem details with a stable `code`; 422 names the invalid
fields; 401, 403, 404 and 409 are distinct; `page` and `pageSize` with a maximum
of 100 plus `sort` and `filter`; timestamps stored as UTC `datetime2(3)` and
displayed in Dhaka; business dates as `yyyy-MM-dd`; `X-Correlation-Id` echoed.

**Reason.** A phone must be able to show an error as it is. Stable codes let the
client translate without parsing prose. A hard page cap protects the database.
UTC storage with a Dhaka display removes the classic six-hour error.

## 5. Data requirements

### 5.1 Entities

| Entity | Purpose | Key rules |
|---|---|---|
| Tenant | Client company | Code unique |
| User | Login identity | Email unique per company; fixed role; deactivated, never deleted; at least one active company administrator per company |
| RefreshToken | Session rotation | Hash stored, never the raw token; revoked on logout |
| Driver | Person who drives | Employee code unique per company; English and Bangla names; preferred language required |
| Vehicle | Truck | Registration unique per company; active flag; row version |
| Document | Licence, registration or insurance | One active per owner and type; issue date not in the future; expiry required and after issue; a future expiry is valid; renewal supersedes |
| Trip | Planned journey | One company; planned start and end; status machine |
| Assignment | Driver and vehicle on a trip | One active per trip; stores eligibility snapshot |
| LetterTemplate | Plain-text template | Code, language and version unique per company; approved before use |
| LetterRule | Versioned rule | Immutable once published; version increments; driver-preferred language policy; per-language conflict key reserved for both languages |
| LetterRuleConflictKey | Published conflict reservation | Unique on company, event, document type, template code and language; one English row and one Bangla row per rule; warning rules use document type None |
| Letter | Rendered issuance | Immutable; unique on company, driver, rule lineage and subject reference |
| LetterSuppression | Recorded suppression | Driver, letter event, subject reference, rule lineage, reason and lift date; keyed on the cool-down key |
| OutboxMessage | Delivery queue | Written with the letter; attempts, last error, next attempt |
| IdempotencyRecord | Mobile replay store | Unique on company, actor and key; stores request hash and response; retained 24 hours |
| AuditEntry | Change history | Append-only; company, actor, entity, before and after, UTC instant; retained indefinitely |

### 5.2 Invariants

1. No tenant-owned row references another company's row.
2. A document issue date is not in the future. Its expiry is mandatory and after
   the issue date, and a future expiry is valid. A document with a missing or
   unparseable expiry is invalid and is rejected at write and blocked at
   eligibility.
3. A licence belongs to a driver; a registration or insurance belongs to a
   vehicle; exactly one owner is set.
4. An assignment belongs to a trip, driver and vehicle in one company; exactly
   one active assignment exists per trip.
5. A published rule version is never updated.
6. A letter references one rule version and one subject reference and is never
   updated.
7. A letter is unique on the exact-rule unique key: company, driver, rule lineage
   and subject reference. A suppression is keyed on the cool-down key: company,
   driver, letter event and subject reference, across rule versions, inside the
   cool-down.
8. A published conflict key is unique on company, event, document type, template
   code and language. Both the English and the Bangla key are reserved, and a
   warning rule uses document type None.
9. An idempotency record is unique on company, actor and key, and is retained for
   at least 24 hours.
10. An audit row is never updated or deleted by the application and is retained
    indefinitely.

### 5.3 SQL Server storage rules

| Concern | Rule |
|---|---|
| User text | `nvarchar`, never `varchar`, for names, letters and any Bangla |
| Time | `datetime2(3)` in UTC; Dhaka conversion at the boundary and in display fields |
| Money | Not used in this release; future money uses `decimal(18,2)` |
| Concurrency | `rowversion` on mutable aggregates such as Vehicle, Driver, Trip, LetterRule draft |
| Tenancy | `TenantId` first in composite indexes |
| Conflict keys | Filtered unique index on company, event, document type, template code and language where the rule is published and not disabled; one row per language |
| One-letter key | Unique index on company, driver, rule lineage and subject reference |
| Cool-down key | Index on company, driver, letter event and subject reference, with the suppression window |
| Audit | Insert-only permissions; no update or delete grant for the application role |
| Collation | Unicode-safe collation; Bangla sorting verified with a seed test |
| Search | Indexed name and registration columns; `LIKE` with escaped input, parameterized |

### 5.4 Seed data

The idempotent seed creates three client companies, one user per role per company,
80 vehicles, 110 drivers, documents on both sides of expiry in Dhaka, English and
Bangla templates for licence, registration, insurance and warning, and at least
two published rules. Every seeded rule holds both language templates; no
single-language rule is seeded. Seed records are marked so a re-run does not
duplicate them.

## 6. Non-functional requirements

| ID | Requirement | Verification |
|---|---|---|
| NFR-01 | Eligibility decision p95 under 100 ms with the seeded fleet | Performance test |
| NFR-02 | Reads under 300 ms and writes under 800 ms at p95 with 50 users | Performance test |
| NFR-03 | 20 mobile writes per second with no duplicate and no lost write; idempotency records retained 24 hours | Load test and idempotency test |
| NFR-04 | Adaptive password hashing; no secret in source, logs or history | Code review and secret scan |
| NFR-05 | Rate limits: login 10 attempts per minute per IP and account; refresh 30 per minute per account; letter-triggering endpoints 60 per minute per company; excess returns 429 `RATE_LIMITED` | API test and configuration review |
| NFR-06 | HTTPS in deployment; HSTS, CSP, nosniff, frame denial, referrer policy; CORS allowlist | Header test |
| NFR-07 | Structured logs with correlation id; no password, token, full email body or unmasked identifier; logs retained 30 days | Log review and tests |
| NFR-08 | Dispatcher safe on more than one instance using row locks | Concurrency test |
| NFR-09 | All lists page and cap at 100 | API test |
| NFR-10 | Zero compiler warnings and zero lint findings; no rule disabled | CI output |
| NFR-11 | API line coverage at least 80 percent; console at least 65 percent | Coverage report |
| NFR-12 | Sign-in and user screens meet WCAG 2.1 AA | Accessibility review |
| NFR-13 | Clean clone to running system under 15 minutes | Timed clean-clone check |
| NFR-14 | Bangla round-trips as UTF-8 in API, console, search and letters | Round-trip test |
| NFR-15 | Every schema change is a migration that applies to empty and existing databases | Migration test |
| NFR-16 | Audit is append-only, transactionally consistent and retained indefinitely | Integration test and retention review |
| NFR-17 | All ten console screens meet WCAG 2.1 AA for labels, focus, contrast and keyboard operation | Accessibility review and Playwright |
| NFR-18 | 10 of 10 console screen requirements have a passing Playwright test | Playwright suite |

## 7. Security and privacy

### 7.1 Authentication and authorization

- Email and password only; no SMS login.
- Adaptive hashing; plaintext storage is forbidden.
- 15-minute access token, 7-day rotating refresh token, logout revocation.
- Lockout after 5 failures for 15 minutes, audited.
- Server-side role policies on every route. 401 for no token, 403 for a wrong
  role, 404 for a foreign or out-of-scope record.
- A user cannot deactivate their own account; a company keeps at least one
  active company administrator.
- Platform administrator tenant switch is explicit and audited.
- CORS restricted to the console origin; no wildcard on authenticated routes.

### 7.2 Tenant and object isolation

- Company from the token only.
- EF Core global query filter plus SQL Server row-level security.
- Own-record filter for drivers.
- Per-route cross-company tests on every identifier route.
- Background jobs run under one company context.
- 404 bodies do not confirm existence.

### 7.3 Input, output and template safety

- Request validation on type, length, format and allowlist.
- Parameterized SQL only; no string concatenation.
- Request body size limit.
- Template renderer is a whitelist substitution; no evaluator.
- HTML views encode every substituted value.
- Error bodies carry no stack trace, path, framework version or database detail.

### 7.4 Logging and audit

- Structured logs with timestamp, correlation id, level and message.
- No password, token, full email body or unmasked personal identifier.
- Logs are retained 30 days.
- Audit append-only, written in the same transaction as the change, retained
  indefinitely.
- Audit query is filtered by company and actor.
- Security-relevant events, including lockout and authorization failure, are
  logged with the correlation id.

### 7.5 Secrets and supply chain

- `.env.example` holds placeholders only; `.env` is ignored.
- No secret in source, test fixture or history.
- Dependency lock files committed; vulnerability scan in CI.
- Docker base images pinned; no `latest` in production.

### 7.6 Privacy

- **Data minimisation.** Collect only the identity, contact, licence and
  document data needed for eligibility, letters and audit. No national identity
  number, salary, health record or GPS location is stored.
- **Purpose limitation.** Data is used for eligibility, assignment, letter
  delivery, audit and support only. No marketing or secondary use.
- **Retention.** Operational records are retained for this release; audit is
  retained indefinitely; logs are retained 30 days; idempotency records are
  retained 24 hours; expired and revoked refresh tokens are purged.
- **No PII in URLs or logs.** Email, phone, licence number and letter body never
  appear in a URL query string, a log line or a telemetry event. Error bodies
  carry only the document type, expiry date and checked instant needed to act.
- **Letter-body handling.** A rendered letter is personal data. It is readable by
  the owning HR officer and the driver only, never appears in logs or error
  bodies, and a resend uses the stored body rather than re-rendering it.
- **Audit access and export.** Audit is readable by the company administrator and
  the platform administrator; platform access requires the audited tenant switch.
  Exports are capped, audited and read-only; v1 has no bulk export.
- **Incident evidence.** Security events are logged with the correlation id and
  no personal content, so an incident can be traced without copying personal
  data into the log store.

## 8. Verification and acceptance

### 8.1 Test levels

| Level | Scope | Tool |
|---|---|---|
| Unit | Dhaka arithmetic, eligibility, cool-down and subject-reference keys, conflict key, validation, renderer, fire date, working-day shift | xUnit |
| Integration | Query filters, row-level security, outbox, idempotency, migrations, seed | xUnit with real SQL Server |
| API | Every endpoint, valid and invalid input, 401, 403, 404, 409, 422, paging | WebApplicationFactory |
| Security | Cross-company on every route, injection, template abuse, lockout, guard refusals | API suite |
| UI | Sign-in and lockout, the two guards, all ten screens, refusal, dry run, Bangla rendering | Playwright |
| Build | Clean clone, one command, migrations, seed, coverage, lint | Make and CI |

### 8.2 Named test obligations

```text
Auth_WhenTokenMissing_Returns401
Auth_WhenValidCredentials_ReturnsTokens
Auth_WhenFiveFailures_LocksAndAudits
Auth_WhenLogout_RevokesRefreshToken
Auth_WhenRoleNotPermitted_Returns403
Users_WhenCompanyAdminCreatesUser_Succeeds
Users_WhenDuplicateEmail_ReturnsConflict
Users_WhenDeactivated_KeepsHistoryAndBlocksLogin
Users_WhenReactivated_SignsInAgain
Users_WhenDeactivatingSelf_IsRejected
Users_WhenDeactivatingLastCompanyAdmin_IsRejected
PlatformAdmin_WhenSwitchingTenant_IsAudited
Tenants_WhenPlatformAdminCreatesCompany_Succeeds
Tenants_WhenDuplicateCode_ReturnsConflict
Tenants_WhenNonPlatformCaller_ReturnsForbidden
Audit_WhenChangeCommitted_WritesAppendOnlyEntry
Audit_WhenUpdateOrDeleteAttempted_IsRejected
Eligibility_WhenDocumentExpiresTodayDhaka_IsValid
Eligibility_WhenDocumentExpiredAtMidnightDhaka_IsBlocked
Eligibility_WhenExpiryMissing_IsBlockedAsInvalid
Eligibility_WhenExpiryNotAfterIssue_IsBlockedAsInvalid
Eligibility_WhenIssueDateFuture_IsBlockedAsInvalid
Eligibility_WhenExpiryFuture_IsValid
Eligibility_WhenServerInUtc_EvaluatesInDhaka
Eligibility_WhenLicenceExpired_ReturnsDocumentExpired
Eligibility_WhenRegistrationExpired_ReturnsDocumentExpired
Eligibility_WhenInsuranceExpired_ReturnsDocumentExpired
Document_WhenExpiryMissing_Returns422
Document_WhenExpiryBeforeIssue_Returns422
Document_WhenIssueDateFuture_Returns422
Document_WhenRenewed_SupersedesAndKeepsHistory
DocumentStatus_WhenEvaluatedInDhaka_ReturnsStatus
Assignment_WhenRefused_WritesNoAssignment
Assignment_WhenPlannedStartAfterExpiry_IsRefused
Assignment_WhenCreated_StoresEligibilitySnapshot
Assignment_WhenCancelled_KeepsHistory
Assignment_WhenDriverOrVehicleOtherTenant_ReturnsNotFound
TripStart_WhenDocumentExpiredAfterAssignment_IsRefused
TripStart_WhenRefused_LeavesTripPlanned
TripStart_WhenSameKeyRepeated_ReturnsOriginalResponse
TripStart_WhenTenRetries_ProducesOneTransition
TripStart_WhenSameKeyDifferentBody_ReturnsConflict
TripStart_WhenKeyMissing_ReturnsBadRequest
TripComplete_WhenRepeated_DoesNotChangeCompletionInstant
Trip_WhenInvalidTransition_ReturnsConflict
Trip_WhenPlannedOnWeekend_IsAllowed
Mobile_WhenUnknownVersion_ReturnsNotFound
MobileDay_WhenCalled_ReturnsOneScreenPayload
MobileDay_WhenOtherDriver_ReturnsNotFound
VehicleRead_WhenOtherTenant_ReturnsNotFound
VehicleWrite_WhenBodyNamesOtherTenant_IgnoresTenant
Vehicle_WhenRegistrationDuplicated_ReturnsConflict
BackgroundEvaluation_WhenRun_ReadsOnlyOwningTenant
Driver_WhenReadsAnotherDriversTrip_ReturnsNotFound
Driver_WhenBanglaNameSaved_RoundTripsUtf8
Driver_WhenPreferredLanguageMissing_Returns422
Search_WhenBanglaOrEnglish_ReturnsMatches
Rule_WhenDraftValid_IsSaved
Rule_WhenDraftInvalid_ReturnsAllErrorsAtOnce
Rule_WhenPublished_IsImmutableAndNewVersionIncrements
Rule_WhenDisabled_StopsEvaluationAndAudits
RulePublish_WhenBanglaTemplateMissing_IsRefused
RulePublish_WhenEnglishTemplateMissing_IsRefused
RulePublish_WhenConflictKeyExists_ReturnsConflict
RuleEvaluation_WhenFireDateReached_SendsOneLetter
RuleEvaluation_WhenJobMissesFireDate_SendsOnceOnNextRun
RuleEvaluation_WhenLetterInsideCoolDown_IsSuppressed
RuleEvaluation_WhenSubjectReferenceChanges_SendsNewLetterInsideCoolDown
RuleEvaluation_WhenDocumentRerecordedWithSameBusinessKey_DoesNotCreateNewEpisode
RuleEvaluation_WhenDifferentDriver_SendsSeparateLetters
RuleEvaluation_WhenEvaluatedTenTimesOnFireDate_CreatesOneLetter
RuleEvaluation_WhenFireDateFallsOnWeekend_SendsNextWorkingDay
TemplateRender_WhenPlaceholderUnknown_FailsWithoutLetter
TemplateRender_WhenScriptContent_IsEncodedNotExecuted
TemplateRender_WhenValueMissing_FailsWithoutLetter
TemplateRender_WhenEnglishAndBangla_RendersBoth
Letter_WhenIssued_StoresRenderedBodyBeforeSend
Letter_WhenTemplateChangesAfterIssue_KeepsOriginalBody
Outbox_WhenDeliveryFails_RetriesThenDeadLetters
Outbox_WhenDeadLettered_IsVisibleAndResendable
DryRun_WhenRun_WritesNoLetterOutboxOrAttempt
DryRun_WhenSuppressed_ShowsReasonAndLiftDate
DryRun_WhenComparedToLive_Agrees
Error_WhenValidationFails_Returns422NamingFields
Error_WhenConflict_Returns409StableCode
Error_WhenNotFound_Returns404WithoutLeak
List_WhenPageSizeAbove100_IsCapped
List_WhenSortedAndFiltered_IsStable
Time_WhenStored_IsUtcAndReturnedWithDhakaDisplay
OpenApi_WhenComparedToRoutes_MatchesEveryEndpoint
Seed_WhenDatabaseEmpty_IsIdempotent
Test_WhenMakeTest_RunsAllSuitesAndCoverage
Build_WhenCleanClone_RunsWithOneCommand
SecretScan_WhenHistoryScanned_FindsNoSecret
Ui_SignIn_ShowsRoleHome
Ui_Menu_ShowsOnlyPermittedActions
Ui_SignIn_WhenLockedOut_ShowsLockoutMessage
Ui_SignIn_WhenDeactivated_ShowsMessage
Ui_UserCrud_CreatesEditsDeactivates
Ui_Users_CreatesEditsDeactivatesReactivates
Ui_Vehicles_ShowsDocumentStatus
Ui_Drivers_ShowsLicenceStatusAndLanguage
Ui_Documents_RecordsAndShowsSuperseded
Ui_Assignment_ShowsRefusalInline
Ui_Rules_ValidatesPublishesAndDisables
Ui_DryRun_ShowsWouldSendAndSuppressed
Ui_Letters_ShowsBodyAndResends
Ui_Dashboard_ShowsExpiringPendingAndDeadLetters
Ui_BanglaText_RendersWithoutTransliteration
```

A requirement without a named passing test is not complete. Every acceptance
criterion in `user-stories.md` maps to at least one of these names.

### 8.3 Decision-to-test matrix

| Decision | Test obligations |
|---|---|
| D-01 | `Eligibility_WhenDocumentExpiresTodayDhaka_IsValid`, `Eligibility_WhenDocumentExpiredAtMidnightDhaka_IsBlocked`, `Eligibility_WhenExpiryMissing_IsBlockedAsInvalid`, `Eligibility_WhenExpiryNotAfterIssue_IsBlockedAsInvalid`, `Eligibility_WhenIssueDateFuture_IsBlockedAsInvalid`, `Eligibility_WhenExpiryFuture_IsValid`, `Eligibility_WhenServerInUtc_EvaluatesInDhaka`, `Document_WhenExpiryMissing_Returns422`, `Document_WhenExpiryBeforeIssue_Returns422`, `Document_WhenIssueDateFuture_Returns422` |
| D-02 | `Rule_WhenDraftInvalid_ReturnsAllErrorsAtOnce`, `RulePublish_WhenBanglaTemplateMissing_IsRefused`, `RulePublish_WhenEnglishTemplateMissing_IsRefused`, `RulePublish_WhenConflictKeyExists_ReturnsConflict`, `Rule_WhenPublished_IsImmutableAndNewVersionIncrements`, `RuleEvaluation_WhenFireDateReached_SendsOneLetter` |
| D-03 | `RuleEvaluation_WhenLetterInsideCoolDown_IsSuppressed`, `RuleEvaluation_WhenSubjectReferenceChanges_SendsNewLetterInsideCoolDown`, `RuleEvaluation_WhenDocumentRerecordedWithSameBusinessKey_DoesNotCreateNewEpisode`, `RuleEvaluation_WhenDifferentDriver_SendsSeparateLetters`, `RuleEvaluation_WhenEvaluatedTenTimesOnFireDate_CreatesOneLetter`, `RuleEvaluation_WhenJobMissesFireDate_SendsOnceOnNextRun` |

### 8.4 Acceptance gate

The design is accepted when the requirements, stories and design artifacts are
consistent; the ERD matches the planned migrations; every graded behaviour has a
requirement, a story, a checkpoint and a named test; the ten screen
requirements each have a passing Playwright test; and no open question is blank.

## 9. Revision note

**2026-12-13.** Version 1.1. Three decisions were corrected after review, and
this pass closes the supporting gaps they exposed.

- **D-01.** A future expiry is valid. Invalid means a missing or unparseable
  expiry, an expiry not after the issue date, or a future issue date. A bad date
  is rejected at write with 422 and fails closed at eligibility. The summary,
  the detailed section, the definitions, invariant 2 and the Document entity now
  say the same thing.
- **D-02.** Every letter rule requires approved English and Bangla templates of
  one family. English-only and Bangla-only rules are out of scope in v1, warning
  rules use document type None, and the conflict key is reserved for both
  languages. The summary and the detailed section now state all of it.
- **D-03.** The subject reference is DocumentType:DocumentNumber:IssueDate, never
  a database row id. The cool-down is keyed on driver, letter event and subject
  reference across rule versions, and the exact-rule unique key remains the
  primary duplicate guard. The definitions now separate the exact-rule unique
  key from the cool-down key.

This pass also adds 3.6 Interface obligations, expands D-11 with the SQL Server
comparison and its costs, adds the Exact-rule unique key and Cool-down key
definitions, corrects the Episode and Cool-down definitions, updates invariant 2
and the Document entity, adds NFR-17 and NFR-18 with concrete rate and retention
limits, adds 7.6 Privacy, and adds the missing named tests with the
decision-to-test matrix. The endpoint catalogue also adds platform-admin
`GET /api/v1/tenants` and `POST /api/v1/tenants`, audited, with the tenant
creation, duplicate-code and non-platform-caller tests. No decision ID was
renumbered or retired.

## 10. Approval

| Gate | Approver | Date |
|---|---|---|
| Software requirements | Fuad Hasan, under the initial standing instruction to run inception | 2026-12-11 |
| Decision correction | Fuad Hasan, requested on his behalf | 2026-12-13 |

BMAD agent: John


## 24. Version 1.2 - Gap remediation specification

FR-HR-15 to FR-HR-28 and FR-Q-01 to FR-Q-08 in `requirements.md` are normative.
The decisions D-02, D-04, D-09 and D-12 are unchanged; this version states the
behaviour that was previously only implied by them.

### 24.1 Daily evaluation

- The evaluator runs at 00:05 Dhaka and every 15 minutes while the process is up.
- For each published rule and company it evaluates the range from the stored last
  evaluated Dhaka date (or today when none) to today, inclusive.
- It stores the last evaluated date per rule and company; a restart creates one
  catch-up run, not one per missed day.
- Issuance uses the same service as a manual run, so the unique letter key and the
  cool-down still apply. Running twice in a day issues nothing the second time.

### 24.2 Warning episodes

- `POST /api/v1/warnings` records a driver, a reason and the actor.
- The subject reference is the warning episode id.
- A published warning rule evaluates episodes inside the range and issues one
  letter per episode in the driver's language; a second run does not duplicate.

### 24.3 Rule versions

- `POST /api/v1/rules/{id}/new-version` clones a published or draft rule into a
  draft with the same rule lineage and version n+1.
- Publishing version n+1 marks earlier published versions `superseded` and
  releases their conflict keys so the new version can publish.
- `GET /api/v1/rules/{id}/versions` returns every version of the lineage, newest
  first; every earlier version stays readable by id.

### 24.4 Delivery

- `RecipientRoles` is a comma list of driver, fleet_manager and hr_officer.
- One outbox row is created per recipient role with the resolved address.
- The dispatcher updates the letter to sent, failed or dead_letter with the
  attempt count and last error.

### 24.5 Console and output

- Rules: edit draft, validate, publish, new version, history, run, disable with a
  reason.
- Templates: list, create the next language version, approve.
- Letters: list with status, detail, print HTML, resend.
- Dashboard: expiring documents, pending letters and dead letters.
- Warnings: record an episode and see letters produced by the warning rule.

### 24.6 Quality and tenancy

- Live runs accept no future date; a future range returns 422.
- A template render failure returns 409 `TEMPLATE_RENDER_FAILED` and writes no letter.
- Audit rows join the business transaction.
- Idempotent refusals replay the stored problem body.
- A SQL Server security policy filters every tenant table by
  `SESSION_CONTEXT('TenantId')`; the API sets it on each connection. A connection
  without the context sees no tenant rows.

## 25. Revision history

- **2026-12-14.** Version 1.2 states the daily evaluation, warning, versioning,
  delivery, console and tenancy behaviour required by the gap audit.
