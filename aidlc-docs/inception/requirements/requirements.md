# Requirements

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Document:** Requirements and functional requirements (FRD half)
**Version:** 1.0
**Date:** 2026-12-11
**Status:** Approved for design
**Owner:** Fuad Hasan, learner
**Source brief:** `docs/hr-question-paper-project-3.md`
**Baseline:** `docs/project-3-requirements.md` and `docs/project-3-scope-decisions.md`

## 1. Intent analysis

| Item | Finding |
|---|---|
| User request | Build the Acme Logistics fleet and HR letters backend: a tenanted REST API, a versioned mobile API for drivers, configurable HR letter rules, safe bilingual templates and an operating console. |
| Request type | New project, greenfield |
| Scope estimate | System-wide: fleet domain, identity, tenancy, rules, letters, delivery, audit and console |
| Complexity estimate | Complex: six graded behaviours, multi-tenant isolation, time-zone boundaries, idempotency and a rule engine |
| Requirements depth | Comprehensive, with traceability and named verification for every acceptance criterion |
| Delivery boundary | This run completes inception: requirements, stories, design, ERD and unit planning. Feature code starts only after the design gate and unit gate are approved. |

The brief is the contract. The high-level platform document is a pattern source
only where it strengthens a graded behaviour. Where the two differ, the brief
wins.

## 2. The graded contract

| Brief item | Required behaviour | Primary requirements |
|---|---|---|
| 01 | An expired licence, registration or insurance blocks assignment and trip start, judged in Dhaka time | FR-ELG-01 to FR-ELG-07 |
| 02 | A versioned mobile API where a retry never makes a second trip | FR-MOB-01 to FR-MOB-08 |
| 03 | Every record belongs to one client company and no company sees another's | FR-TEN-01 to FR-TEN-04, FR-SCP-01 to FR-SCP-03 |
| 04 | HR rules stored as data send one letter per cool-down, in the driver's language, retried on mail failure | FR-RUL-01 to FR-RUL-06, FR-LTR-01 to FR-LTR-06 |
| 05 | A dry run of any rule that sends nothing | FR-DRY-01 to FR-DRY-04 |
| 06 | Templates are text and never execute as code | FR-TPL-01 to FR-TPL-05 |

## 3. Scope

### 3.1 In scope

- Client companies, users, roles, sessions, lockout and deactivation.
- Vehicles, drivers with Bangla and English names, and documents for licence,
  registration and insurance.
- Eligibility evaluation in Asia/Dhaka at assignment and at trip start.
- Trips, assignments, cancellation and the trip lifecycle.
- Versioned mobile API with mandatory idempotency for writes.
- Letter templates, rule authoring, validation, conflict detection, publish,
  versioning and disable.
- Exact fire-date evaluation, cool-down suppression, letter records, outbox,
  retry, dead-letter and resend.
- Dry run over the same evaluation engine with zero business writes.
- Append-only audit for eligibility, rule, letter, user and tenant changes.
- Paginated reads, Bangla and English search, problem-details errors and a
  committed OpenAPI contract.
- Ten Angular console screens that display API decisions and hold no business
  rule.
- Migrations, idempotent seed, one-command start, automated tests and coverage.

### 3.2 Out of scope

A mobile app, GPS tracking, fuel, maintenance, bulk downloads, payroll,
attendance, leave, recruitment, separation and final settlement, PDF letters,
MFA at launch, SMS, in-app notifications, client billing and statutory reports
beyond simple counts. These are deferred because none is graded.

### 3.3 Working-time rules

- The weekend is Friday and Saturday.
- Sunday to Thursday are working days.
- Dates, deadlines and letter fire dates are judged in Asia/Dhaka, UTC+06:00.
- Instants are stored in UTC and displayed in Dhaka.
- A letter whose fire date falls on Friday or Saturday is dispatched on the next
  working day, without losing the one-letter-per-episode guarantee.

## 4. Actors and permissions

| Actor | Scope | Main capabilities |
|---|---|---|
| Platform administrator | All companies, explicit audited tenant switch | Create companies, manage any user, read operational data, health |
| Company administrator | Own company | Manage users and roles in the company, read audit |
| Fleet manager | Own company | Vehicles, drivers, documents, assignments, dispatch refusal, fleet dashboard |
| HR officer | Own company | Rules, dry run, letters, resend, driver read, HR dashboard |
| Driver | Own records only | Today's assignment, start and complete own trip, own letters |
| Assessor | Seeded data per company | Call every graded behaviour through Swagger and run the suites |

| Capability | Platform admin | Company admin | Fleet manager | HR officer | Driver |
|---|---|---|---|---|---|
| Create client company | Yes | No | No | No | No |
| Manage users in company | Yes | Yes | No | No | No |
| Record vehicles and drivers | No | No | Yes | Read | No |
| Create or cancel assignment | No | No | Yes | No | No |
| Start and complete own trip | No | No | No | No | Yes |
| Author, validate and publish rules | No | No | No | Yes | No |
| Run a dry run | No | No | Read | Yes | No |
| Read letters | All companies | Own company | Own company | Own company | Own letters |
| Read audit | All companies | Own company | No | No | No |

## 5. Functional requirements

Each requirement is testable. The verification column names the primary test or
inspection that proves it. Stories carry the Given/When/Then acceptance criteria.

### 5.1 Identity and access

| ID | Requirement | Verification |
|---|---|---|
| FR-AUTH-01 | Users sign in with email and password. Passwords are stored only as adaptive hashes through ASP.NET Core Identity. A successful sign-in returns a 15-minute JWT access token and a 7-day rotating refresh token. | `Auth_WhenValidCredentials_ReturnsTokens` |
| FR-AUTH-02 | Five consecutive failed sign-ins for one account lock it for 15 minutes. The lockout is audited and the response does not reveal whether the email exists. | `Auth_WhenFiveFailures_LocksAndAudits` |
| FR-AUTH-03 | Logout revokes the refresh token. A revoked, expired or malformed token returns 401. | `Auth_WhenLogout_RevokesRefreshToken` |
| FR-AUTH-04 | Company administrators manage users only inside their company. Platform administrators may manage any company. Users are deactivated, never deleted, and deactivation blocks sign-in while preserving history. | `Users_WhenDeactivated_KeepsHistoryAndBlocksLogin` |
| FR-AUTH-05 | Email is unique per company. A duplicate returns 409. Role values are a fixed set: platform admin, company admin, fleet manager, HR officer and driver. | `Users_WhenCompanyAdminCreatesUser_Succeeds` |
| FR-SCP-01 | A driver sees only their own trips and letters. Company staff see only their own company. A record outside the caller's scope or company returns 404, never 403. | `Driver_WhenReadsAnotherDriversTrip_ReturnsNotFound` |
| FR-SCP-02 | Server-side policies enforce every role restriction. A missing or invalid token returns 401. An authenticated caller without the role returns 403. No endpoint relies on the console hiding an action. | `Auth_WhenRoleNotPermitted_Returns403` |
| FR-SCP-03 | A platform administrator reads another company's data only after an explicit tenant-switch operation that is audited with the actor, the from-company and the to-company. | `PlatformAdmin_WhenSwitchingTenant_IsAudited` |

### 5.2 Tenancy and audit

| ID | Requirement | Verification |
|---|---|---|
| FR-TEN-01 | Every tenant-owned row carries a client-company identifier. The identifier comes from the access token, never from a body, query or route value. | `VehicleRead_WhenOtherTenant_ReturnsNotFound` |
| FR-TEN-02 | EF Core global query filters scope reads and writes. SQL Server row-level security is a second layer. A query that bypasses the filter is reviewed and logged. | `BackgroundEvaluation_WhenRun_ReadsOnlyOwningTenant` |
| FR-TEN-03 | A foreign identifier on any route returns 404 with a generic problem body that does not confirm the record exists. A tenant value supplied in a body or query is ignored for scoping. | `VehicleWrite_WhenBodyNamesOtherTenant_IgnoresTenant` |
| FR-TEN-04 | Background evaluation, outbox dispatch and audit writes run with one tenant context and never read another company's rows. | `BackgroundEvaluation_WhenRun_ReadsOnlyOwningTenant` |
| FR-AUD-01 | Audit records actor, company, entity type, entity id, action, before value, after value, UTC instant and correlation id. | `Audit_WhenChangeCommitted_WritesAppendOnlyEntry` |
| FR-AUD-02 | Audit is written in the same transaction as the change. A change without its audit record cannot commit. | `Audit_WhenChangeCommitted_WritesAppendOnlyEntry` |
| FR-AUD-03 | Audit is append-only. No API or database role used by the application can update or delete an audit row. | `Audit_WhenUpdateOrDeleteAttempted_IsRejected` |

### 5.3 Fleet master data and documents

| ID | Requirement | Verification |
|---|---|---|
| FR-FLT-01 | Fleet managers record vehicles with a registration unique per company, make, model, year, active flag and row version. | `Vehicle_WhenRegistrationDuplicated_ReturnsConflict` |
| FR-FLT-02 | Fleet managers record drivers with an employee code unique per company, English name, Bangla name, phone, email, licence number, preferred language and active flag. | `Driver_WhenBanglaNameSaved_RoundTripsUtf8` |
| FR-FLT-03 | Preferred language is required and is either `bn` or `en`. A missing or unsupported value returns 422 naming the field. | `Driver_WhenPreferredLanguageMissing_Returns422` |
| FR-FLT-04 | Documents cover licence, registration and insurance. One active document exists per owner and type. Issue date and expiry date are required, and expiry must be after issue. Renewal supersedes the previous document and keeps it readable. | `Document_WhenRenewed_SupersedesAndKeepsHistory` |
| FR-FLT-05 | Document status is computed at the requested instant in Dhaka as valid, expiring within 30 days, expired or missing. Lists filter and sort by status. | `DocumentStatus_WhenEvaluatedInDhaka_ReturnsStatus` |
| FR-FLT-06 | An invalid document, for example expiry before issue, returns 422 with the field errors and writes nothing. | `Document_WhenExpiryBeforeIssue_Returns422` |

### 5.4 Eligibility

| ID | Requirement | Verification |
|---|---|---|
| FR-ELG-01 | Eligibility checks the driver's active licence and the vehicle's active registration and insurance at the action instant, converted to Asia/Dhaka. | `Eligibility_WhenLicenceExpired_ReturnsDocumentExpired` |
| FR-ELG-02 | A document whose expiry date is today in Dhaka is valid through 23:59:59.999 +06:00. It is expired from 00:00 +06:00 on the next day. | `Eligibility_WhenDocumentExpiresTodayDhaka_IsValid` |
| FR-ELG-03 | A missing or unparseable expiry, an expiry that is not after the issue date, or an issue date in the future blocks as invalid. A future expiry is valid. The system never guesses a legal date. | `Eligibility_WhenExpiryMissing_IsBlockedAsInvalid`; `Eligibility_WhenExpiryNotAfterIssue_IsBlockedAsInvalid`; `Eligibility_WhenExpiryFuture_IsValid` |
| FR-ELG-04 | A licence, registration or insurance failure returns 409 `DOCUMENT_EXPIRED`, names the document type, its expiry date and the instant checked, and writes no assignment row. | `Assignment_WhenRefused_WritesNoAssignment` |
| FR-ELG-05 | An expired document between assignment and trip start blocks the start with the same contract and leaves the trip in its previous state. | `TripStart_WhenDocumentExpiredAfterAssignment_IsRefused` |
| FR-ELG-06 | There is no fleet-manager override of an expiry block in v1. | `Assignment_WhenRefused_WritesNoAssignment` |
| FR-ELG-07 | The same decision is returned whether the server clock is in UTC or Dhaka; the boundary is always evaluated in Asia/Dhaka. | `Eligibility_WhenServerInUtc_EvaluatesInDhaka` |

### 5.5 Assignments and trips

| ID | Requirement | Verification |
|---|---|---|
| FR-ASG-01 | A fleet manager creates an assignment for a trip, driver and vehicle in the same company. Exactly one active assignment exists per trip. | `Assignment_WhenCreated_StoresEligibilitySnapshot` |
| FR-ASG-02 | Assignment stores an eligibility snapshot with the checked instant, documents, statuses and the decision. | `Assignment_WhenCreated_StoresEligibilitySnapshot` |
| FR-ASG-03 | Trip status follows planned, assigned, in progress, completed or cancelled. An invalid transition returns 409 and changes nothing. | `Trip_WhenInvalidTransition_ReturnsConflict` |
| FR-ASG-04 | Cancelling an assignment is audited and does not delete history. | `Assignment_WhenCancelled_KeepsHistory` |
| FR-ASG-05 | A driver, vehicle or trip outside the caller's company returns 404. | `Assignment_WhenDriverOrVehicleOtherTenant_ReturnsNotFound` |
| FR-ASG-06 | Trips may be planned on any calendar day; the Friday and Saturday weekend governs working-day deadlines and letter dispatch, not the right to operate a truck. | `Trip_WhenPlannedOnWeekend_IsAllowed` |

### 5.6 Mobile API and idempotency

| ID | Requirement | Verification |
|---|---|---|
| FR-MOB-01 | The driver surface is versioned by URL segment at `/api/mobile/v1`. An unknown segment returns 404. Inside a major version, change is additive only. A deprecated version returns `Deprecation` and `Sunset` headers for one release. | `Mobile_WhenUnknownVersion_ReturnsNotFound` |
| FR-MOB-02 | Every mobile write requires an `Idempotency-Key` of 8 to 128 characters. A missing or malformed key returns 400 naming the header. | `TripStart_WhenKeyMissing_ReturnsBadRequest` |
| FR-MOB-03 | The server stores key, request hash, response status and response body per company and actor. The same key and body replays the stored response. The same key with a different body returns 409 `IDEMPOTENCY_CONFLICT` and changes nothing. | `TripStart_WhenSameKeyDifferentBody_ReturnsConflict` |
| FR-MOB-04 | Ten identical start requests with one key produce exactly one trip transition and ten identical responses. | `TripStart_WhenTenRetries_ProducesOneTransition` |
| FR-MOB-05 | Repeating completion does not change the recorded completion instant. | `TripComplete_WhenRepeated_DoesNotChangeCompletionInstant` |
| FR-MOB-06 | `/api/mobile/v1/me/day` returns the driver's day in one call: profile, today's assignment, trip, vehicle, document status, warnings and the Dhaka business date. | `MobileDay_WhenCalled_ReturnsOneScreenPayload` |
| FR-MOB-07 | A mobile read or write for another driver returns 404. | `MobileDay_WhenOtherDriver_ReturnsNotFound` |
| FR-MOB-08 | Trip start re-runs eligibility at the actual start instant before any state change. | `TripStart_WhenDocumentExpiredAfterAssignment_IsRefused` |

### 5.7 Template requirements

| ID | Requirement | Verification |
|---|---|---|
| FR-TPL-01 | Templates are plain text stored in the database with code, language, version, subject template, body template, approval status and approval actor. | `TemplateRender_WhenEnglishAndBangla_RendersBoth` |
| FR-TPL-02 | Placeholders use double braces, for example `{{DriverName}}` and `{{ExpiryDate}}`, and are checked against a per-event whitelist. An unknown placeholder fails validation and names itself. | `TemplateRender_WhenPlaceholderUnknown_FailsWithoutLetter` |
| FR-TPL-03 | Rendering only substitutes looked-up values. Nothing is evaluated, compiled or executed. A template containing a script element is preserved as text and encoded in any HTML view. | `TemplateRender_WhenScriptContent_IsEncodedNotExecuted` |
| FR-TPL-04 | A missing value at render writes no letter and reports the failure. There is no silent empty substitution for a required placeholder. | `TemplateRender_WhenValueMissing_FailsWithoutLetter` |
| FR-TPL-05 | English and Bangla templates with the same placeholder set both render completely. Bangla text round-trips as UTF-8 without transliteration. | `TemplateRender_WhenEnglishAndBangla_RendersBoth` |
| FR-TPL-06 | A template must be approved before a rule can publish. An unapproved or missing language template blocks publish. | `RulePublish_WhenBanglaTemplateMissing_IsRefused` |

### 5.8 Rules as data

| ID | Requirement | Verification |
|---|---|---|
| FR-RUL-01 | A rule carries name, event, document type, direction, offset in days, template code, cool-down in days, recipient roles, a fixed driver-preferred language policy and enabled flag. Every rule requires approved English and Bangla templates. Warning rules use document type None. Events are licence expiry, registration expiry, insurance expiry and warning. | `Rule_WhenDraftValid_IsSaved` |
| FR-RUL-02 | A draft rule can be saved and edited. A separate validation call returns every error at once: required fields, offset 0 to 180, cool-down 1 to 365, approved English and Bangla templates, whitelisted placeholders and known recipient roles. | `Rule_WhenDraftInvalid_ReturnsAllErrorsAtOnce` |
| FR-RUL-03 | Publishing requires the HR officer role, re-runs validation, runs conflict detection and creates an immutable version. A published rule cannot be edited; a change creates version n+1. | `Rule_WhenPublished_IsImmutableAndNewVersionIncrements` |
| FR-RUL-04 | The conflict key is company, event, document type, template code and language, evaluated separately for every language the rule promises. A second published rule sharing a key returns 409 and names the existing rule. | `RulePublish_WhenConflictKeyExists_ReturnsConflict` |
| FR-RUL-05 | A published rule can be disabled with a reason. Disable is audited, stops future evaluation and preserves history. | `Rule_WhenDisabled_StopsEvaluationAndAudits` |
| FR-RUL-06 | The rule's fire date is expiry date plus or minus the offset in Dhaka. It fires once when the fire date has arrived and no letter exists for that rule lineage and subject reference. A missed day is caught up once. A Friday or Saturday fire date dispatches on the next working day. | `RuleEvaluation_WhenJobMissesFireDate_SendsOnceOnNextRun` |

### 5.9 Letters and delivery

| ID | Requirement | Verification |
|---|---|---|
| FR-LTR-01 | A letter is rendered in the driver's preferred language, stores the template version, data snapshot, subject and body, and is immutable after issue. | `Letter_WhenIssued_StoresRenderedBodyBeforeSend` |
| FR-LTR-02 | A letter is stored before any send attempt. A later template change does not alter a past letter. | `Letter_WhenTemplateChangesAfterIssue_KeepsOriginalBody` |
| FR-LTR-03 | A second letter for the same driver, letter event and subject reference inside the cool-down is suppressed with a reason and a lift date, regardless of rule lineage, template wording or rule version. A renewed document creates a new subject reference and may issue immediately. A re-record of the same document with the same business key does not. | `RuleEvaluation_WhenLetterInsideCoolDown_IsSuppressed`; `RuleEvaluation_WhenDocumentRerecordedWithSameBusinessKey_DoesNotCreateNewEpisode` |
| FR-LTR-04 | The outbox row is written in the same transaction as the letter and holds the full recipient and body. | `Outbox_WhenDeliveryFails_RetriesThenDeadLetters` |
| FR-LTR-05 | Delivery retries at 1, 5, 15 and 60 minutes and then 6 hours, with a configurable maximum of 5 attempts by default. After the maximum the message is dead-lettered, visible with its last error and resendable. | `Outbox_WhenDeadLettered_IsVisibleAndResendable` |
| FR-LTR-06 | Letters are one per episode. The unique key of company, driver, rule lineage and subject reference is the exact-rule duplicate guard; the cool-down is the cross-version guard keyed on company, driver, letter event and subject reference. | `RuleEvaluation_WhenEvaluatedTenTimesOnFireDate_CreatesOneLetter` |

### 5.10 Dry run

| ID | Requirement | Verification |
|---|---|---|
| FR-DRY-01 | HR runs a published rule over a date range, optionally narrowed by driver or vehicle. The dry run uses the same evaluation engine as the live path. | `DryRun_WhenComparedToLive_Agrees` |
| FR-DRY-02 | The result lists each candidate with would-send, language, reason, template, fire date, and suppression reason and lift date where applicable. | `DryRun_WhenSuppressed_ShowsReasonAndLiftDate` |
| FR-DRY-03 | The summary counts would-send, suppressed and skipped in plain language. | `DryRun_WhenRun_WritesNoLetterOutboxOrAttempt` |
| FR-DRY-04 | A dry run writes no letter, outbox, suppression or delivery-attempt row and sends no email. Read-only request logging is not a business write. | `DryRun_WhenRun_WritesNoLetterOutboxOrAttempt` |

### 5.11 API, search, paging and time

| ID | Requirement | Verification |
|---|---|---|
| FR-API-01 | Errors use RFC 9457 problem details with a stable `code`, a human sentence, a correlation id and, for validation, a field map. The status codes 400, 401, 403, 404, 409 and 422 are distinct and carry no stack trace. | `Error_WhenValidationFails_Returns422NamingFields` |
| FR-API-02 | List endpoints accept `page`, `pageSize` (default 20, maximum 100), `sort` from an allowlist and `filter`. Paging is stable and capped. | `List_WhenPageSizeAbove100_IsCapped` |
| FR-API-03 | Search matches Bangla and English driver names, vehicle registrations and document numbers. Bangla is stored as Unicode and searched without transliteration. | `Search_WhenBanglaOrEnglish_ReturnsMatches` |
| FR-API-04 | Every instant is stored as UTC `datetime2(3)` and returned as ISO 8601 UTC plus a Dhaka display value at +06:00. Business dates use `yyyy-MM-dd`. | `Time_WhenStored_IsUtcAndReturnedWithDhakaDisplay` |
| FR-API-05 | The OpenAPI contract is committed at `docs/api/openapi.yaml`, includes request and response examples and matches every route the code exposes. | `OpenApi_WhenComparedToRoutes_MatchesEveryEndpoint` |
| FR-API-06 | `X-Correlation-Id` is accepted or generated, echoed on the response and written to logs and audit. | `Error_WhenConflict_Returns409StableCode` |
| FR-API-07 | A foreign or out-of-scope identifier returns 404 with a generic body and no existence leak. | `Error_WhenNotFound_Returns404WithoutLeak` |

### 5.12 Console, operations and seed

| ID | Requirement | Verification |
|---|---|---|
| FR-CON-01 | The Angular console has ten routed screens: sign-in, users, vehicles, drivers, documents, dispatch, rules, dry run, letters and dashboard. It holds no business rule; it displays API decisions and errors. | `Ui_Assignment_ShowsRefusalInline` |
| FR-CON-02 | Screens use real labels, keyboard reachability, a phone layout and one visual style. Bangla renders without transliteration. | `Ui_BanglaText_RendersWithoutTransliteration` |
| FR-OPS-01 | `make install` and `make run` start SQL Server and the API from a clean clone. `make test` runs unit, API and Playwright suites and writes coverage. | `Build_WhenCleanClone_RunsWithOneCommand` |
| FR-OPS-02 | Schema changes ship as EF Core migrations that apply to an empty and an existing database. The seed is idempotent. | `Seed_WhenDatabaseEmpty_IsIdempotent` |
| FR-OPS-03 | Health endpoints `/health/live` and `/health/ready` report process and database readiness. | `Build_WhenCleanClone_RunsWithOneCommand` |
| FR-OPS-04 | No secret is committed. `.env.example` lists every setting with a placeholder; `.env` is ignored. | `SecretScan_WhenHistoryScanned_FindsNoSecret` |

## 6. Non-functional requirements

| ID | Requirement | Measure and verification |
|---|---|---|
| NFR-01 | Eligibility latency | p95 under 100 ms with 80 vehicles and 110 drivers on the reference environment |
| NFR-02 | API latency | Reads under 300 ms and writes under 800 ms at p95 with 50 concurrent users |
| NFR-03 | Mobile write throughput | 20 writes per second with no duplicate and no lost write |
| NFR-04 | Credential safety | Adaptive hashing only; no plaintext password, key or token in source, logs or history |
| NFR-05 | Abuse protection | Rate limits on login, refresh and letter-triggering endpoints |
| NFR-06 | Transport and headers | HTTPS in deployment, HSTS, CSP, nosniff, frame denial, referrer policy, CORS restricted to the console origin |
| NFR-07 | Log safety | Structured logs with timestamp, correlation id, level and message; no password, token, full email body or unmasked personal identifier |
| NFR-08 | Dispatcher safety | Safe to run as more than one instance using row locks on claimed outbox messages |
| NFR-09 | Paging | Every list pages and caps at 100 rows |
| NFR-10 | Build cleanliness | Zero compiler warnings and zero linter findings; rules are never disabled to hide a finding |
| NFR-11 | Coverage | At least 80 percent line coverage on API domain logic and 65 percent on the console; every rule has a named test |
| NFR-12 | Accessibility | Console sign-in and user screens meet WCAG 2.1 AA for labels, focus and contrast |
| NFR-13 | Reproducibility | A clean clone reaches a running system in under 15 minutes on the reference environment |
| NFR-14 | Bangla fidelity | Bangla round-trips as UTF-8 in API, console, search and letters; `nvarchar` is used for all user text |
| NFR-15 | Migration safety | Every schema change is a versioned migration that applies to an empty and an existing database |
| NFR-16 | Audit integrity | Audit is append-only and transactionally consistent with the change it records |

Reference environment: 4 vCPU, 8 GB RAM, SQL Server 2022 on SSD, one API
instance, one console origin.

## 7. Constraints and assumptions

### 7.1 Constraints

- ASP.NET Core on .NET 10, Entity Framework Core, SQL Server 2022, Angular
  standalone components and Playwright.
- SQL Server runs through Docker Compose for local development; the API and
  console each have a Dockerfile and a `.dockerignore`.
- The API is the product. Swagger must demonstrate every graded behaviour with
  seed data.
- The repository stays free of application code until the design gate and unit
  gate are approved.
- No AI tool folder, setting or co-author is committed.
- Commit messages start with a type: feat, fix, refactor, docs, test or chore.

### 7.2 Assumptions

- Acme has 80 trucks, 110 drivers, three client companies and one depot.
- Drivers have a phone client supplied elsewhere; this project exposes the API
  only.
- Email is delivered through an SMTP relay or a local capture server in tests.
- The three client companies are seeded with mixed Bangla and English drivers.
- There is no statutory retention period in scope; all records are retained in
  this release.
- A letter's subject reference for an expiry episode is the stable business key
  DocumentType:DocumentNumber:IssueDate, not the database row id. A renewal with a
  new issue date or number creates a new reference; a corrected re-record of the
  same document does not.

## 8. Open questions and resolutions

The brief leaves three points open. All three are decided in the SRS with the
choice, the reason and the consequence.

| Open point | Resolution | SRS decision |
|---|---|---|
| What "expires today" means | Valid through the end of the Dhaka day; expired at the next Dhaka midnight; missing or invalid blocks | D-01 |
| How a rule is written, validated and kept from clashing | Versioned data, validate-all-errors, per-language conflict key, immutable published version | D-02 and D-04 |
| Cool-down length and what counts as the same letter | 30 days default, 1 to 365, same driver, letter event and subject reference across rule versions | D-03 |

The remaining open items in the working baseline are closed here:

| Item | Resolution |
|---|---|
| Console depth | Ten screens, no dispatch board |
| Override of an expiry block | Not permitted in v1 |
| PDF letters | Not in this release; rendered body plus print HTML |
| Seed companies and languages | Three companies, mixed Bangla and English |
| Repository visibility and starter | Public repository, starter `.gitignore` retained |

## 9. Traceability

| Brief item | Business requirement | Functional requirements | Epic | Stories | QA | Primary tests |
|---|---|---|---|---|---|---|
| 01 Expired documents block | BR-04 | FR-ELG-01 to FR-ELG-07, FR-ASG-01, FR-ASG-02 | EP-04 | US-09, US-10, US-11 | QA-040 to QA-054 | `Eligibility_WhenDocumentExpiresTodayDhaka_IsValid`, `Eligibility_WhenDocumentExpiredAtMidnightDhaka_IsBlocked`, `Assignment_WhenRefused_WritesNoAssignment`, `TripStart_WhenDocumentExpiredAfterAssignment_IsRefused` |
| 02 Versioned mobile API, retry safe | BR-05 | FR-MOB-01 to FR-MOB-08 | EP-05 | US-12, US-13, US-14, US-15 | QA-060 to QA-068 | `TripStart_WhenSameKeyRepeated_ReturnsOriginalResponse`, `TripStart_WhenSameKeyDifferentBody_ReturnsConflict`, `Mobile_WhenUnknownVersion_ReturnsNotFound` |
| 03 No data crossing companies | BR-06 | FR-TEN-01 to FR-TEN-04, FR-SCP-01 to FR-SCP-03 | EP-02 | US-03, US-04, US-05 | QA-020 to QA-026 | `VehicleRead_WhenOtherTenant_ReturnsNotFound`, `Driver_WhenReadsAnotherDriversTrip_ReturnsNotFound` |
| 04 Rules as data, one letter per cool-down, driver language, retry | BR-07, BR-08 | FR-RUL-01 to FR-RUL-06, FR-TPL-01 to FR-TPL-06, FR-LTR-01 to FR-LTR-06 | EP-06, EP-07 | US-16, US-17, US-18, US-19, US-20, US-21 | QA-070 to QA-102 | `RuleEvaluation_WhenLetterInsideCoolDown_IsSuppressed`, `RuleEvaluation_WhenSubjectReferenceChanges_SendsNewLetterInsideCoolDown`, `Outbox_WhenDeliveryFails_RetriesThenDeadLetters` |
| 05 Dry run sends nothing | BR-09 | FR-DRY-01 to FR-DRY-04 | EP-08 | US-22 | QA-090 to QA-094 | `DryRun_WhenRun_WritesNoLetterOutboxOrAttempt`, `DryRun_WhenComparedToLive_Agrees` |
| 06 Templates are text, never code | BR-10 | FR-TPL-01 to FR-TPL-06 | EP-06 | US-18 | QA-078 to QA-082 | `TemplateRender_WhenPlaceholderUnknown_FailsWithoutLetter`, `TemplateRender_WhenScriptContent_IsEncodedNotExecuted` |

The full story-level trace is in `epics.md`, `user-stories.md` and
`qa-checkpoints.md`. The design trace is in `application-design/architecture.md`.

## 10. Verification summary

| Level | Scope | Tool |
|---|---|---|
| Unit | Dhaka boundaries, eligibility arithmetic, cool-down, conflict key, validation, renderer, fire date and working-day shift | xUnit |
| Integration | Query filters, row-level security, outbox retry, idempotency store, migrations and seed against real SQL Server | xUnit with SQL Server |
| API | Every endpoint with valid and invalid input, 401, 403, 404, 409, 422 and paging | WebApplicationFactory |
| Security | Cross-tenant reads and writes on every route, injection, template abuse, lockout | xUnit API suite |
| UI | Sign-in, user CRUD, assignment refusal, dry run, Bangla rendering | Playwright |
| Build | Clean clone, one-command start, migrations, seed, coverage and lint | Make targets and CI |

A requirement without a named passing test is not complete.

## 11. Approval

| Gate | Approver | Date | Evidence |
|---|---|---|---|
| Requirements Analysis | Fuad Hasan, under the initial standing instruction to run inception | 2026-12-11 | `aidlc-docs/audit.md` |

BMAD agent: Mary
