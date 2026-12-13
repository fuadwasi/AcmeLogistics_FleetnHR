# Project 3 - Fleet and HR Letters: Compiled Requirements

**Status:** Draft for confirmation
**Date:** 2026-12-11
**Repository:** `Acme_Logistics`
**Compiled from:**
- `docs/hr-question-paper-project-3.md` - the assessed brief, treated as the contract
- `docs/High-Level_Requirements_Bangladesh_HR_Employee_Management_Platform.md` - the broader platform draft, treated as a pattern source
- `docs/erp-assessment-dos-and-donts 2.srt` - the assessment rules

This is the single requirement file the build will be planned from. It is deliberately narrower than the high-level platform document: the brief is graded, the platform draft is not.

## 1. How the two source documents were reconciled

| Source | What it contributes | How it is used |
|---|---|---|
| Project 3 question paper | The six graded behaviours, the scenario, the three decisions, the out-of-scope list | Adopted in full as the contract |
| High-level platform requirements | Auth, tenancy, audit, outbox, templates, rule engine, stack choice | Adopted where it strengthens a graded behaviour; the rest deferred |
| Assessment SRT | `aidlc-docs/` artifacts, BMAD agent naming, architecture and ERD, named tests, clean linters, README, typed commits, no secrets | Treated as acceptance conditions for the submission itself |

The platform document defers the fleet module to "Phase 4, if required". The brief makes it the whole task. That conflict is resolved in favour of the brief: **fleet dispatch is the product**, and the platform's Phase 1 foundations are reused only where they make a graded behaviour stronger.

## 2. Scope decision

### 2.1 Build

| Area | Included | Why |
|---|---|---|
| Fleet domain | Vehicles, drivers, licences, registration, insurance, trips, assignments | The brief cannot be demonstrated without it |
| Eligibility gate | Expiry check at assignment and at trip start, Dhaka time | Graded item 01 |
| Mobile API | Versioned driver surface, one call per screen, idempotent writes | Graded item 02 |
| Tenant isolation | Client-company scoping on every row and route, 404 outside | Graded item 03 |
| Rule engine | Rules as data, validation, conflict detection, cool-down | Graded item 04 |
| Letters | Bilingual templates, safe rendering, outbox with retry and dead-letter | Graded items 04 and 06 |
| Dry run | Preview with no letter, no email, no side effect | Graded item 05 |
| Audit | Attribution for eligibility, rule and letter changes | Supports items 01 and 04; assessment expects evidence |
| Web console | Angular sign-in, route guards, role navigation, user CRUD, plus operational list/detail, assignment form, rule editor and dry-run screens. **No dispatch board in this release.** | Explicit user requirement, and makes the system demonstrable |

### 2.2 Defer

Separation and final settlement, the legal rule engine with counsel approval, payroll, attendance, leave, recruitment, PDF letter generation, MFA, SMS, in-app notifications, client billing, GPS, fuel, maintenance, bulk downloads, and a mobile application.

These are deferred because none is graded, and each would consume delivery time that the six graded behaviours need.

## 3. Assessment conditions (from the SRT)

These are not optional. They decide pass or fail independently of the feature code.

| Condition | How this plan satisfies it |
|---|---|
| Repository stays public until results | Repository visibility recorded at submission; nothing pushed after the deadline |
| Plan before code | This file, then architecture and ERD, then stories, then code |
| Requirements, design and stories live in `aidlc-docs/` | Business documents published there; this compiled file is the working source in `docs/` |
| Every question answered; a blank answer counts as missing | Section 9 answers the brief's three questions with a reason; open items are listed in section 15 |
| Each business document names the BMAD agent that wrote it | `BMAD agent:` line at the end of every business document |
| Architecture diagram in `aidlc-docs/inception/application-design/` | `architecture.md` with a Mermaid component diagram and a text fallback |
| ERD in the same folder | `erd.md` with a Mermaid `erDiagram` and a text fallback |
| Every rule and edge case has a test named after the case | Test naming convention in section 13; one test per business rule and per boundary |
| Linters report nothing | `dotnet format --verify-no-changes`, Angular lint and Prettier checks in CI |
| README covers setup, run and test | Required deliverable, written in the same phase as the first runnable code |
| Commit messages start with a type | `feat`, `fix`, `refactor`, `docs`, `test`, `chore` only |
| Keep the starter `.gitignore`; add `.dockerignore` beside each Dockerfile | Both are Phase 0 deliverables |
| Never commit a password, key or token; old commits are checked | Secrets only in `.env.example` and user secrets; no secret in history |
| No AI tool folder, skill or setting committed | `.gitignore` excludes `.agents/`, `.opencode/`, `.aidlc/`, caches |
| No AI co-author in commits | Author is the learner only |
| Anything the brief leaves open: choose, then write the choice and reason in the SRS | Section 9 |
| Short on time: cut scope, keep a story that works | Section 14 orders the work so the graded six are complete before anything optional |

## 4. Actors

| Actor | Needs | Sees |
|---|---|---|
| Platform administrator | Create client companies, manage users across tenants, health | All tenants, operational data read-only |
| Client-company administrator | Manage their own users and roles | Their company |
| Fleet manager | Record vehicles and drivers, assign trips, act on expiring documents | Their company |
| HR officer | Author and publish rules, run dry runs, follow letter delivery | Their company |
| Driver | See today's assignment, start and complete a trip on a weak signal | Their own day only |
| Assessor | Call every graded behaviour in Swagger and read the tests | Seeded data per company |

## 5. The six graded requirements

### 5.1 Expired documents block assignment and trip start (brief item 01)

**Requirement.** A driver licence, a vehicle registration or a vehicle insurance policy that is expired at the evaluated instant shall block both assignment and trip start. The decision is made in Asia/Dhaka, and the refusal names the document, its expiry date and the instant checked.

**Acceptance criteria.**

- Recording an insurance that expired at 00:00 Dhaka today and assigning that truck returns 409 `DOCUMENT_EXPIRED`, and no assignment row is written.
- A document expiring at 23:59 Dhaka today still permits an assignment later that day.
- Starting a trip after a document expired between assignment and start returns the same refusal and leaves the trip planned.
- The three document types are each covered by their own test.
- The response is a problem-details body with a stable `code`, a human sentence, and the failing document.

**Trap.** Judging the date in UTC instead of Dhaka, or blocking at 00:00 on the expiry date itself. Both are wrong under the ruling in section 9.

### 5.2 Versioned mobile API, retry never doubles a trip (brief item 02)

**Requirement.** The driver surface is versioned by URL segment (`/api/mobile/v1`). Every mobile write requires an `Idempotency-Key`. The same key and body replays the stored response; the same key with a different body is refused.

**Acceptance criteria.**

- Ten identical start requests with one key produce exactly one trip transition and ten identical responses.
- The same key with a changed body returns 409 `IDEMPOTENCY_CONFLICT` and changes nothing.
- A missing key returns 400 naming the header.
- Repeating trip completion does not change the recorded completion instant.
- An unknown mobile version returns 404, not a fallback.

### 5.3 No data crosses client companies (brief item 03)

**Requirement.** Every tenant-owned row carries the client-company identifier. The identifier comes from the access token, never from a request. A record outside the caller's company returns 404, never 403.

**Acceptance criteria.**

- For every route that accepts an identifier, a request from another company returns 404 with a generic body.
- A tenant identifier supplied in a body or query is ignored for scoping.
- Background evaluation runs inside one tenant and reads no other company's rows.
- A platform administrator can switch tenant only through an explicit, audited operation.
- The automated suite contains a cross-tenant test for every route.

### 5.4 Rules as data, one letter per cool-down, driver language, retry (brief item 04)

**Requirement.** HR defines a rule as data: event, document type, offset and direction, template, cool-down, recipients and language policy. Publishing is validated, conflict-checked and immutable; a change publishes a new version. A letter is suppressed inside the cool-down, rendered in the driver's preferred language, stored before sending, and retried through an outbox.

**Acceptance criteria.**

- A draft rule can be saved and validated; validation returns every error at once.
- A rule missing the Bangla template cannot be published.
- A second rule with the same event, document type, template and language cannot be published; the response names the existing rule.
- A published rule cannot be edited; a change creates version n+1.
- A second firing for the same driver, rule and subject reference inside the cool-down is suppressed with a reason and a lift date.
- A renewed document creates a new subject reference and may produce a new letter immediately.
- A letter is stored with its rendered body before any send attempt.
- A failed send retries with backoff and reaches dead-letter after the configured maximum.

### 5.5 Dry run sends nothing (brief item 05)

**Requirement.** HR can dry-run a published rule over a date range, optionally narrowed by driver or vehicle, and see what would be sent, to whom, in which language and why. The dry run uses the same evaluation engine as the live path and writes nothing.

**Acceptance criteria.**

- The result lists each candidate with would-send, language, reason, template, and suppression reason and date where applicable.
- No letter row, no outbox row and no email exists after a dry run.
- The summary reports counts of would-send, suppressed and skipped in plain language.
- The dry run and a live evaluation over the same fixture agree.

### 5.6 Templates are text and never execute (brief item 06)

**Requirement.** Templates are plain text stored in the database with a language, version and approval status. Placeholders use `{{Name}}` and are checked against a whitelist per event. Rendering only substitutes looked-up values; nothing is evaluated; unknown placeholders fail validation; a missing value fails the render.

**Acceptance criteria.**

- A template containing `<script>` is preserved as text and encoded in any HTML view.
- An unknown placeholder fails validation and names itself.
- A missing value at render writes no letter and reports the failure.
- An English and a Bangla template with the same placeholders both render completely.
- Bangla text round-trips as UTF-8 without transliteration.

## 6. Retained platform requirements

These come from the high-level document because they strengthen a graded behaviour or the assessment.

| ID | Requirement | Source | Graded link |
|---|---|---|---|
| `R-AUTH-01` | Email and password sign-in for all users; no SMS | HLR `AU-01`, `D-01` | Console requirement |
| `R-AUTH-02` | Passwords hashed with PBKDF2 at 100,000 iterations or Argon2id | HLR `AU-01` | Assessment: no plaintext secrets |
| `R-AUTH-03` | Lockout after a configurable number of failures, audited | HLR `AU-03` | Console requirement |
| `R-AUTH-04` | Short access token plus rotating refresh token, revocable | HLR `AU-04` | Mobile API |
| `R-AUTH-05` | Role-based policies checked on the server; 401 and 403 distinct | HLR section 9 | Item 03 |
| `R-AUTH-06` | Users are deactivated, not deleted; history keeps a named actor | HLR `AU-08` | Audit |
| `R-TEN-01` | Tenant identifier on every owned row, resolved from the token | HLR section 8 | Item 03 |
| `R-TEN-02` | EF Core global query filter; SQL Server row-level security as a second layer | HLR section 8 | Item 03 |
| `R-TEN-03` | Cross-tenant identifier returns 404 | HLR section 8 | Item 03 |
| `R-AUD-01` | Audit records actor, entity, before and after, UTC instant, correlation id | HLR section 10 | Items 01, 04 |
| `R-AUD-02` | Audit written in the same transaction as the change | HLR section 10 | Assessment evidence |
| `R-AUD-03` | Audit is append-only; no update or delete endpoint | HLR section 10 | Assessment evidence |
| `R-EQ-01` | Outbox row holds the full message and is written with the business action | HLR `EQ-01`, `EQ-02` | Item 04 |
| `R-EQ-02` | Retry with increasing delays; dead-letter after a configurable maximum | HLR `EQ-03`, `EQ-04` | Item 04 |
| `R-EQ-03` | Rendered body stored, so a later template change does not alter a past letter | HLR `EQ-05` | Items 04, 06 |
| `R-LT-01` | Letter types include licence expiry, insurance expiry and warning | HLR section 5.7 | Items 01, 04 |
| `R-LT-02` | Letters are immutable; a correction creates a new letter | HLR `LT-07` | Item 04 |

## 7. Explicitly deferred

| Deferred item | Source | Reason |
|---|---|---|
| Separation requests and approvals | HLR `SP-01` to `SP-06` | Not graded; large workflow |
| Final settlement, gratuity, provident fund, payments | HLR `ST-01` to `ST-09` | Not graded; requires counsel-verified rules |
| Legal rule engine with jurisdiction and dual approval | HLR `LG-01` to `LG-07` | Not graded; overlaps the letter rule engine only in name |
| Payroll, attendance, leave, recruitment | HLR scope | Not graded |
| PDF letter output | HLR `LT-05` | Rendered body plus print view satisfies the brief; PDF is a later addition |
| MFA, SMS, notifications | HLR `AU-06`, section 12 | Not graded; adds delivery risk |
| Soft-delete identifier rewrite and restore | HLR section 5.5 | Replaced by deactivation, which preserves the audit actor |
| Bulk import, reports, statutory dashboards | HLR `EM-07`, Phase 4 | Not graded |

## 8. Roles and permissions

| Capability | Platform admin | Company admin | Fleet manager | HR officer | Driver |
|---|---|---|---|---|---|
| Create client company | Yes | No | No | No | No |
| Manage users in company | Yes | Yes | No | No | No |
| Record vehicles and drivers | No | No | Yes | Read | No |
| Create and cancel assignment | No | No | Yes | No | No |
| Start and complete own trip | No | No | No | No | Yes |
| Author and publish rules | No | No | No | Yes | No |
| Dry run | No | No | Read | Yes | No |
| Read letters | All tenants | Own company | Own company | Own company | Own letters |
| Read audit | All tenants | Own company | No | No | No |

## 9. Decisions the brief leaves open

### D-01 What "expires today" means

A document whose expiry date is 11 December 2026 is valid for the whole of 11 December in Asia/Dhaka, until 23:59:59.999 +06:00, and is expired from 00:00 +06:00 on 12 December. Eligibility is evaluated at the action instant: the planned start for an assignment, the actual start for a trip. A future expiry is valid and expected. A null or unparseable expiry, an expiry that is not after the issue date, or an issue date in the future is invalid, and invalid blocks.

**Reason.** A depot reads "expires on the 11th" as "legal on the 11th". Blocking at 00:00 on the 11th strands a truck that is insured for the whole day and teaches dispatchers to distrust the system. Midnight-to-midnight matches the wording on the paper and removes a partial-day ambiguity. Treating an unknown date as invalid is the only safe failure, because the alternative is to guess a legal date.

**Consequence.** A trip planned to cross midnight must be re-checked at start, which is why the gate exists twice. Tests sit on both sides of midnight Dhaka and on the equivalent UTC instant.

### D-02 How a rule is written, validated and kept from clashing

A rule is a versioned data row authored in the console or by API. It carries name, event, document type, offset and direction, template, cool-down, recipients and a fixed driver-preferred language policy; every rule requires English and Bangla templates. Saving creates or edits a draft. Validation is a separate call returning every error at once: required fields, offset 0 to 180 days, cool-down 1 to 365 days, approved English and Bangla templates, placeholders on the whitelist, and known recipient roles. Publishing requires the HR role, re-runs validation, runs conflict detection and creates an immutable version.

Conflict detection uses a deterministic key of tenant, event, document type, template and language, reserved for both English and Bangla. Two rules sharing it conflict, and the second cannot publish; the response names the existing rule. A change publishes version n+1 and the earlier version stays readable.

**Reason.** The observed defect is a doubled letter, produced either by two rules firing on the same event with the same template, or by one rule edited in place so nobody can reconstruct what was sent. The conflict key catches the first; immutability plus versioning catches the second. Re-validating at publish matters because a template can be unapproved between save and publish.

**Consequence.** HR cannot repair a published rule in place; they publish a new version, which is what an auditor wants. One template per event and language becomes canonical, which is the point.

### D-03 Cool-down length and what counts as the same letter

The default cool-down is 30 days, configurable per rule from 1 to 365. "The same letter" means the same driver, the same letter event and the same subject reference, regardless of rule lineage, template wording or rule version. The subject reference is a stable business key: document type, document number and issue date for an expiry letter, and the warning episode id for a warning. It is not the database row id, so a corrected re-record keeps the same reference while a genuine renewal creates a new one and may issue immediately; a retry, a re-evaluation or a new rule version does not.

**Reason.** Thirty days matches the monthly review cycle, absorbs a retry storm and a daily evaluation, and still allows a fresh warning on a renewed document or a new violation. Keying on the stable document reference rather than the driver is what makes a renewal produce a letter without weakening duplicate protection; keying the cool-down on the event rather than the rule lineage stops a republished rule from re-sending the same episode.

**Consequence.** The dry run must show the lift date for a suppressed letter, because a suppression is otherwise invisible. Rewording a template or publishing a new rule version does not reset the clock, which is intended: a rewording is not a new event.

### D-04 Mobile API versioning

URL-segment versioning at `/api/mobile/v1`. Inside a major version, change is additive only. A breaking change gets a new segment; the old one stays for one release with `Deprecation` and `Sunset` headers. An unknown segment returns 404.

**Reason.** A phone in the field updates on its own schedule. Segment versioning is visible in Swagger, trivially routable, and needs no content negotiation.

### D-05 Idempotency

Every mobile write requires an `Idempotency-Key` of 8 to 128 characters. The server stores key, request hash, response status and body per tenant and driver. The same key and body replays the stored response; the same key and a different body returns 409.

**Reason.** A dropped response is indistinguishable from a failed request. Replay is the only behaviour that gives the driver a correct screen and the ledger one trip. Storing the response, not just the key, means the retry sees the same body.

### D-06 Tenant resolution

The tenant comes from the access token. A body, query or route value that names a tenant is ignored for scoping. A foreign identifier returns 404.

**Reason.** Trusting a request parameter is the standard multi-tenant breach. 404 rather than 403 avoids confirming that another company's record exists.

### D-07 Language selection

A letter renders in the driver's preferred language. If that language's template is missing or unapproved, the rule cannot publish; there is no silent fallback at send time.

**Reason.** A silent fallback produces an English letter for a Bangla reader, which is the failure the brief describes. Failing at publish puts the problem in front of HR while it is cheap to fix.

### D-08 Delivery retry

Exponential backoff at 1, 5, 15 and 60 minutes, then 6 hours, maximum 5 attempts, configurable. After the maximum the message is dead-lettered, visible with its last error, and resendable.

**Reason.** A transient SMTP outage clears within an hour; a permanent one should surface quickly rather than retry for a day. Five attempts covers the realistic transient window without hiding a misconfiguration.

### D-09 Authentication

ASP.NET Core Identity for credential storage and hashing; JWT access tokens of 15 minutes; refresh tokens of 7 days with rotation; lockout after 5 failures for 15 minutes.

**Reason.** Short access tokens bound the damage of a lost phone; rotation makes a stolen refresh token detectable; Identity removes hand-rolled hashing.

### D-10 Stack

ASP.NET Core on .NET 10, Entity Framework Core, SQL Server 2022, Angular with standalone components. Local development through Docker Compose for SQL Server, with an application Dockerfile and a `.dockerignore` beside it.

**Reason.** The high-level document already commits to this stack, the assessment expects containers and a `.dockerignore`, and EF Core plus SQL Server gives migrations, row-level security and query filters in one place.

### D-11 Letter output

A letter stores a rendered subject and body plus a print-friendly HTML view. No PDF is generated in this release.

**Reason.** The brief grades the letter's language and content, not its file format. PDF adds a font-embedding dependency that consumes time better spent on the graded six.

## 10. Data model

| Entity | Purpose | Key rules |
|---|---|---|
| `Tenant` | Client company | Code unique |
| `User` | Login identity | Email unique per tenant; role fixed set; deactivated, never deleted |
| `RefreshToken` | Session rotation | Hash stored, never the raw token |
| `Driver` | Person who drives | Licence number unique per tenant among active drivers; preferred language required; Bangla name |
| `Vehicle` | Truck | Registration unique per tenant; active flag |
| `Document` | Licence, registration or insurance | One active per subject and type; expiry required and after issue; renewal supersedes |
| `Trip` | Planned journey for a client company | Belongs to one tenant; planned start and end |
| `Assignment` | Driver and vehicle on a trip | One active per trip; stores eligibility snapshot |
| `LetterRule` | Rule data | Immutable once published; version increments; conflict key unique among published rules |
| `LetterTemplate` | Plain-text template | Code, language and version unique; approved before use |
| `Letter` | Rendered issuance | Immutable; references rule version and subject reference |
| `OutboxMessage` | Delivery queue | Written with the letter; attempts, last error, next attempt |
| `IdempotencyRecord` | Mobile replay store | Unique on tenant, driver and key; stores request hash and response |
| `AuditEntry` | Change history | Append-only; tenant, actor, entity, before and after, UTC instant |

Invariants: no tenant-owned row references another tenant's row; a document expiry is mandatory and after its issue date; an assignment belongs to a trip, driver and vehicle in one tenant; a published rule version is never updated; a letter references one rule version and one subject reference and is never updated; an idempotency record is unique per tenant, driver and key.

## 11. API surface

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/v1/auth/login` | Sign in |
| POST | `/api/v1/auth/refresh` | Rotate tokens |
| POST | `/api/v1/auth/logout` | Revoke refresh token |
| GET, POST | `/api/v1/users` | List and create users |
| GET, PUT, DELETE | `/api/v1/users/{id}` | Read, update, deactivate |
| GET, POST | `/api/v1/vehicles` | List and create vehicles |
| GET, PUT | `/api/v1/vehicles/{id}` | Read and update |
| GET, POST | `/api/v1/drivers` | List and create drivers |
| GET, PUT | `/api/v1/drivers/{id}` | Read and update |
| GET, POST | `/api/v1/documents` | List and record documents |
| GET | `/api/v1/eligibility` | Evaluate a driver and vehicle for an instant |
| GET, POST | `/api/v1/assignments` | List and create assignments |
| DELETE | `/api/v1/assignments/{id}` | Cancel an assignment |
| GET, POST | `/api/v1/rules` | List and create draft rules |
| GET, PUT | `/api/v1/rules/{id}` | Read and edit a draft |
| POST | `/api/v1/rules/{id}/validate` | Validate a draft |
| POST | `/api/v1/rules/{id}/publish` | Publish a version |
| POST | `/api/v1/rules/{id}/disable` | Disable with a reason |
| POST | `/api/v1/rules/{id}/dry-run` | Preview without side effects |
| GET, POST | `/api/v1/templates` | List and create templates |
| GET | `/api/v1/letters` | List letters and status |
| GET | `/api/v1/letters/{id}` | Read a letter and attempts |
| POST | `/api/v1/letters/{id}/resend` | Add a delivery attempt |
| GET | `/api/v1/audit` | Filtered audit read |
| GET | `/api/mobile/v1/me/day` | Driver's day in one call |
| POST | `/api/mobile/v1/trips/{id}/start` | Start a trip, idempotent |
| POST | `/api/mobile/v1/trips/{id}/complete` | Complete a trip, idempotent |
| GET | `/health/live`, `/health/ready` | Liveness and readiness |

Conventions: JSON with camelCase; UTC ISO 8601 timestamps; `yyyy-MM-dd` business dates in Dhaka; RFC 9457 problem details with a stable `code`; paging with `page`, `pageSize` (maximum 100), `sort` and `filter`; `X-Correlation-Id` echoed; bearer authentication.

## 12. Non-functional requirements

| ID | Requirement |
|---|---|
| `NFR-01` | Eligibility decision within 100 ms at p95 with 80 vehicles and 110 drivers |
| `NFR-02` | Reads within 300 ms and writes within 800 ms at p95 under 50 concurrent users |
| `NFR-03` | 20 mobile writes per second with no duplicate and no lost write |
| `NFR-04` | No secret in source; passwords hashed; secrets from configuration |
| `NFR-05` | Rate limiting on login, refresh and letter-triggering endpoints |
| `NFR-06` | HTTPS, security headers, CORS restricted to the console origin |
| `NFR-07` | Structured logs with no password, token, full email body or unmasked personal identifier |
| `NFR-08` | Dispatcher safe to run as more than one instance |
| `NFR-09` | List endpoints page and cap at 100 rows |
| `NFR-10` | Zero compiler warnings and zero linter errors |
| `NFR-11` | At least 80 percent line coverage on domain logic; every rule has a named test |
| `NFR-12` | Console sign-in and user screens meet WCAG 2.1 AA |
| `NFR-13` | Clean clone to running system in under 15 minutes on the reference environment |
| `NFR-14` | Bangla text round-trips as UTF-8 in API, console and letters |
| `NFR-15` | Every schema change ships as a versioned migration that applies to an empty and an existing database |

Reference environment: 4 vCPU, 8 GB RAM, SQL Server 2022 on SSD, one API instance.

## 13. Test obligations

Every business rule and edge case gets a test named after the case, in the form `Method_WhenCondition_ExpectOutcome`. A rule without a test is not done.

| Case | Test name |
|---|---|
| Expiry date is today in Dhaka | `Eligibility_WhenDocumentExpiresTodayDhaka_IsValid` |
| Expiry passed at midnight | `Eligibility_WhenDocumentExpiredAtMidnightDhaka_IsBlocked` |
| Expiry missing | `Eligibility_WhenExpiryMissing_IsBlockedAsInvalid` |
| Planned start after expiry | `Assignment_WhenPlannedStartAfterExpiry_IsRefused` |
| Retry of a trip start | `TripStart_WhenSameKeyRepeated_ReturnsOriginalResponse` |
| Key reused with another body | `TripStart_WhenSameKeyDifferentBody_ReturnsConflict` |
| Foreign tenant identifier | `VehicleRead_WhenOtherTenant_ReturnsNotFound` |
| Conflicting rule publish | `RulePublish_WhenConflictKeyExists_ReturnsConflict` |
| Cool-down suppression | `RuleEvaluation_WhenLetterInsideCoolDown_IsSuppressed` |
| Renewal resets the subject | `RuleEvaluation_WhenDocumentRenewed_IssuesNewLetter` |
| Unknown placeholder | `TemplateRender_WhenPlaceholderUnknown_FailsWithoutLetter` |
| Script content in a template | `TemplateRender_WhenScriptContent_IsEncodedNotExecuted` |
| Delivery exhausted | `Outbox_WhenDeliveryFails_RetriesThenDeadLetters` |
| Server clock in UTC | `Eligibility_WhenServerInUtc_EvaluatesInDhaka` |

Levels: unit for eligibility, cool-down, conflict key and rendering; integration for database, query filters, outbox and idempotency; API for every endpoint's 200, 401, 403, 404, 409 and 422; security for cross-tenant and injection; end-to-end with Playwright for sign-in, user CRUD, assignment refusal and dry run.

## 14. Delivery order

The graded six come first; optional breadth comes only after they are complete and tested.

| Phase | Content | Exit condition |
|---|---|---|
| 0 | Repository hygiene, `.gitignore`, solution skeleton, SQL Server via Compose, Dockerfile and `.dockerignore`, README, CI | Clean clone starts the API and database |
| 1 | Auth, users, roles, tenancy, audit | Sign-in and user CRUD work; cross-tenant tests pass |
| 2 | Fleet master data and documents, Angular list and detail screens | Vehicles, drivers and documents recorded with expiry status |
| 3 | Eligibility and assignment | Expired document refused with a reason; snapshot stored |
| 4 | Mobile API and idempotency | Retry safe; day endpoint in one call |
| 5 | Templates, rules, validation, conflict, publish | A rule publishes and a duplicate is refused |
| 6 | Dry run | Preview with zero side effects |
| 7 | Letters, cool-down, outbox, retry, dead-letter | One letter per episode, delivered or dead-lettered visibly |
| 8 | Hardening | Linters clean, coverage floor met, named tests complete, README final |
| 9 | Submission artifacts | `aidlc-docs/` business documents, architecture, ERD, stories |

If time runs short, phases 1 to 7 are the pass line; phase 8 is not optional for submission, and phase 9 is required by the assessment.

## 15. Open items for confirmation

| # | Question | Default if unanswered |
|---|---|---|
| 1 | Is the Angular console limited to login, user CRUD and the operational screens in section 2.1, or does it need a full dispatch board? | The limited set |
| 2 | Should the fleet manager be able to override an expiry block with a recorded reason? | No; the brief says block |
| 3 | Is 30 days the right cool-down for Acme, or should it be shorter for repeated violations? | 30 days, configurable |
| 4 | Should letters be delivered as PDF attachments in this release? | No; rendered body plus print view |
| 5 | Which three client companies and which driver languages should the seed use? | Three companies, mixed Bangla and English |
| 6 | Is the repository already public, and does it carry the starter `.gitignore`? | Add one in Phase 0 |

BMAD agent: Mary
