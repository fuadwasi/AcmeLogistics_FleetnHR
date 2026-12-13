# Requirements

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Document:** Requirements and functional requirements (FRD half)
**Version:** 1.1
**Date:** 2026-12-13
**Status:** Approved for design
**Owner:** Fuad Hasan, learner
**Source brief:** `docs/hr-question-paper-project-3.md`
**Baseline:** `docs/project-3-requirements.md`, `docs/project-3-scope-decisions.md` and `aidlc-docs/inception/requirements/srs.md`

## 1. Intent analysis

| Item | Finding |
|---|---|
| User request | Build the Acme Logistics fleet and HR letters backend: a tenanted REST API, a versioned mobile API for drivers, configurable HR letter rules, safe bilingual templates and a ten-screen operating console. |
| Request type | New project, greenfield |
| Scope estimate | System-wide: fleet domain, identity, user administration, tenancy, rules, letters, delivery, audit and console |
| Complexity estimate | Complex: six graded behaviours, multi-tenant isolation, time-zone boundaries, idempotency, a rule engine and screen-level verification |
| Requirements depth | Comprehensive, with traceability and named verification for every acceptance criterion |
| Delivery boundary | This run completes inception: requirements, stories, design, ERD and unit planning. Feature code starts only after the design gate and unit gate are approved. |

The brief is the contract. The high-level platform document is a pattern source
only where it strengthens a graded behaviour. Where the two differ, the brief
wins.

## 2. The graded contract

| Brief item | Required behaviour | Primary requirements |
|---|---|---|
| 01 | An expired licence, registration or insurance blocks assignment and trip start, judged in Dhaka time | FR-ELG-01 to FR-ELG-07, FR-FLT-04 to FR-FLT-06, FR-ASG-01, FR-ASG-02 |
| 02 | A versioned mobile API where a retry never makes a second trip | FR-MOB-01 to FR-MOB-08 |
| 03 | Every record belongs to one client company and no company sees another's | FR-TEN-01 to FR-TEN-04, FR-SCP-01 to FR-SCP-03 |
| 04 | HR rules stored as data send one letter per cool-down, in the driver's language, retried on mail failure | FR-RUL-01 to FR-RUL-06, FR-LTR-01 to FR-LTR-06 |
| 05 | A dry run of any rule that sends nothing | FR-DRY-01 to FR-DRY-04 |
| 06 | Templates are text and never execute as code | FR-TPL-01 to FR-TPL-06 |

Every graded behaviour is demonstrated through Swagger and through the console
screens in 6.12.1. A screen displays an API decision; it never recomputes one.

## 3. Scope

### 3.1 In scope

- Client companies, users, roles, sessions, lockout and deactivation.
- A console sign-in screen with lockout, deactivated-account, silent-refresh and
  role-home behaviour.
- User administration through list, create, edit role, deactivate and reactivate,
  with no self-deactivation and at least one active company administrator.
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
- Ten routed Angular console screens, one requirement per screen, displaying API
  decisions and holding no business rule.
- Migrations, idempotent seed, one-command start, automated tests and coverage.

### 3.2 Out of scope

A mobile app, GPS tracking, fuel, maintenance, bulk downloads, payroll,
attendance, leave, recruitment, separation and final settlement, PDF letters,
MFA at launch, SMS, in-app notifications, client billing and statutory reports
beyond simple counts. These are deferred because none is graded.

Password reset and administrator-set passwords are also out of scope in v1:
neither is graded, and both add email and outbox scope. English-only and
Bangla-only rule variants are out of scope in v1: every rule requires approved
English and Bangla templates.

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
| Record vehicles | No | No | Yes | No | No |
| Record drivers | No | No | Yes | Read | No |
| Create or cancel assignment | No | No | Yes | No | No |
| Start and complete own trip | No | No | No | No | Yes |
| Author, validate and publish rules | No | No | No | Yes | No |
| Run a dry run | No | No | No | Yes | No |
| Read letters | All companies | Own company | Own company | Own company | Own letters |
| Read audit | All companies | Own company | No | No | No |

## 5. Definitions

These definitions bind every requirement. A requirement that uses one of these
terms carries the meaning below.

| Term | Definition |
|---|---|
| Subject reference | The stable business key of one letter subject. For a licence, registration or insurance episode it is `DocumentType:DocumentNumber:IssueDate`, for example `Insurance:P-100:2026-01-31`. For a warning it is the warning episode id. It is never a database row id, so a corrected re-record of the same document keeps the same reference and a genuine renewal creates a new one. |
| Letter event | One of licence expiry, registration expiry, insurance expiry or warning. |
| Letter episode | One driver, one letter event and one subject reference. |
| Exact-rule unique key | Company, driver, rule lineage and subject reference. It is the primary duplicate guard for a rule. |
| Cool-down key | Company, driver, letter event and subject reference, evaluated across rule versions. It is the second duplicate guard. |
| Cool-down | The number of days during which a second letter for the same cool-down key is suppressed. The default is 30 and a rule may set 1 to 365. |
| Fire date | The Dhaka business date on which a rule dispatches for one subject: the expiry date minus the offset for a before rule, plus the offset for an after rule. |
| Working day | Sunday to Thursday. Friday and Saturday are the weekend. |
| Invalid document | A document with a missing or unparseable expiry, an expiry that is not after the issue date, or an issue date in the future. A future expiry is valid. |
| Active company administrator | A user with the company admin role and the active flag set in one company. |
| Tenant | The client company that owns a row, resolved from the access token and never from a body, query or route value. |

## 6. Functional requirements

Each requirement is testable. The verification column names the primary test or
inspection that proves it. Stories carry the Given/When/Then acceptance criteria.

Requirement identifiers are stable. An existing identifier keeps its meaning for
the life of the project; a new requirement takes the next free identifier in its
family; a withdrawn requirement keeps its identifier and is marked withdrawn.
No identifier is renumbered or reused.

### 6.1 Identity, sign-in and user administration

| ID | Requirement | Verification |
|---|---|---|
| FR-AUTH-01 | Users sign in with email and password. Passwords are stored only as adaptive hashes through ASP.NET Core Identity. A successful sign-in returns a 15-minute JWT access token and a 7-day rotating refresh token. | `Auth_WhenValidCredentials_ReturnsTokens` |
| FR-AUTH-02 | Five consecutive failed sign-ins for one account lock it for 15 minutes. The lockout is audited and the response does not reveal whether the email exists. | `Auth_WhenFiveFailures_LocksAndAudits` |
| FR-AUTH-03 | Logout revokes the refresh token. A revoked, expired or malformed token returns 401. | `Auth_WhenLogout_RevokesRefreshToken` |
| FR-AUTH-04 | Company administrators list, create, edit the role of, deactivate and reactivate users only inside their company. Platform administrators may do the same in any company. Users are deactivated, never deleted; deactivation blocks sign-in and preserves history, and reactivation restores sign-in. Every change is audited. | `Users_WhenDeactivated_KeepsHistoryAndBlocksLogin`; `Users_WhenReactivated_SignsInAgain` |
| FR-AUTH-05 | Email is unique per company. A duplicate returns 409. Role values are a fixed set: platform admin, company admin, fleet manager, HR officer and driver. | `Users_WhenCompanyAdminCreatesUser_Succeeds` |
| FR-AUTH-07 | A user cannot deactivate their own account. The attempt returns 409 `SELF_DEACTIVATION_FORBIDDEN` and changes nothing. A platform administrator is subject to the same rule inside a switched tenant. | `Users_WhenDeactivatingSelf_IsRejected` (QA-148) |
| FR-AUTH-08 | A company always keeps at least one active company administrator. Deactivating the last one, or changing the role of the last one, returns 409 `LAST_COMPANY_ADMIN` and changes nothing. Platform administrators are not counted. | `Users_WhenDeactivatingLastCompanyAdmin_IsRejected` (QA-149) |
| FR-SCP-01 | A driver sees only their own trips and letters. Company staff see only their own company. A record outside the caller's scope or company returns 404, never 403. | `Driver_WhenReadsAnotherDriversTrip_ReturnsNotFound` |
| FR-SCP-02 | Server-side policies enforce every role restriction. A missing or invalid token returns 401. An authenticated caller without the role returns 403. No endpoint relies on the console hiding an action. | `Auth_WhenRoleNotPermitted_Returns403` |
| FR-SCP-03 | A platform administrator reads another company's data only after an explicit tenant-switch operation that is audited with the actor, the from-company and the to-company. | `PlatformAdmin_WhenSwitchingTenant_IsAudited` |

The sign-in screen contract is FR-AUTH-06, specified with the other console
screens in 6.12.1.

### 6.2 Tenancy and audit

| ID | Requirement | Verification |
|---|---|---|
| FR-TEN-01 | Every tenant-owned row carries a client-company identifier. The identifier comes from the access token, never from a body, query or route value. | `VehicleRead_WhenOtherTenant_ReturnsNotFound` |
| FR-TEN-02 | EF Core global query filters scope reads and writes. SQL Server row-level security is a second layer. A query that bypasses the filter is reviewed and logged. | `BackgroundEvaluation_WhenRun_ReadsOnlyOwningTenant` |
| FR-TEN-03 | A foreign identifier on any route returns 404 with a generic problem body that does not confirm the record exists. A tenant value supplied in a body or query is ignored for scoping. | `VehicleWrite_WhenBodyNamesOtherTenant_IgnoresTenant` |
| FR-TEN-04 | Background evaluation, outbox dispatch and audit writes run with one tenant context and never read another company's rows. | `BackgroundEvaluation_WhenRun_ReadsOnlyOwningTenant` |
| FR-TEN-05 | Platform administrators create and list client companies. The routes are platform-admin only and audited. A duplicate company code returns 409 `DUPLICATE_TENANT_CODE`. | `Tenants_WhenPlatformAdminCreatesCompany_Succeeds`; `Tenants_WhenDuplicateCode_ReturnsConflict`; `Tenants_WhenNonPlatformCaller_ReturnsForbidden` |
| FR-AUD-01 | Audit records actor, company, entity type, entity id, action, before value, after value, UTC instant and correlation id. | `Audit_WhenChangeCommitted_WritesAppendOnlyEntry` |
| FR-AUD-02 | Audit is written in the same transaction as the change. A change without its audit record cannot commit. | `Audit_WhenChangeCommitted_WritesAppendOnlyEntry` |
| FR-AUD-03 | Audit is append-only. No API or database role used by the application can update or delete an audit row. | `Audit_WhenUpdateOrDeleteAttempted_IsRejected` |

### 6.3 Fleet master data and documents

| ID | Requirement | Verification |
|---|---|---|
| FR-FLT-01 | Fleet managers record vehicles with a registration unique per company, make, model, year, active flag and row version. | `Vehicle_WhenRegistrationDuplicated_ReturnsConflict` |
| FR-FLT-02 | Fleet managers record drivers with an employee code unique per company, English name, Bangla name, phone, email, licence number, preferred language and active flag. | `Driver_WhenBanglaNameSaved_RoundTripsUtf8` |
| FR-FLT-03 | Preferred language is required and is either `bn` or `en`. A missing or unsupported value returns 422 naming the field. | `Driver_WhenPreferredLanguageMissing_Returns422` |
| FR-FLT-04 | Documents cover licence, registration and insurance. One active document exists per owner and type. Issue date and expiry date are required. The expiry must be after the issue date and the issue date must not be in the future; a future expiry is valid. An invalid document is rejected at write with 422 under FR-FLT-06. Renewal supersedes the previous document and keeps it readable. | `Document_WhenRenewed_SupersedesAndKeepsHistory` |
| FR-FLT-05 | Document status is computed at the requested instant in Dhaka as valid, expiring within 30 days, expired, missing or invalid. Lists filter and sort by status. | `DocumentStatus_WhenEvaluatedInDhaka_ReturnsStatus` |
| FR-FLT-06 | A document with a missing or unparseable expiry, an expiry that is not after the issue date, or an issue date in the future returns 422 with the field errors and writes nothing. A future expiry is accepted. Eligibility still fails closed on legacy rows that predate this rule, under FR-ELG-03. | `Document_WhenExpiryMissing_Returns422`; `Document_WhenExpiryBeforeIssue_Returns422`; `Document_WhenIssueDateFuture_Returns422` |

### 6.4 Eligibility

| ID | Requirement | Verification |
|---|---|---|
| FR-ELG-01 | Eligibility checks the driver's active licence and the vehicle's active registration and insurance at the action instant, converted to Asia/Dhaka. | `Eligibility_WhenLicenceExpired_ReturnsDocumentExpired` |
| FR-ELG-02 | A document whose expiry date is today in Dhaka is valid through 23:59:59.999 +06:00. It is expired from 00:00 +06:00 on the next day. | `Eligibility_WhenDocumentExpiresTodayDhaka_IsValid` |
| FR-ELG-03 | Invalid means a missing or unparseable expiry, an expiry that is not after the issue date, or an issue date in the future. An invalid document blocks assignment and trip start. A future expiry is valid. The system never guesses a legal date. | `Eligibility_WhenExpiryMissing_IsBlockedAsInvalid`; `Eligibility_WhenExpiryNotAfterIssue_IsBlockedAsInvalid`; `Eligibility_WhenIssueDateFuture_IsBlockedAsInvalid`; `Eligibility_WhenExpiryFuture_IsValid` |
| FR-ELG-04 | A licence, registration or insurance failure returns 409 `DOCUMENT_EXPIRED`, names the document type, its expiry date and the instant checked, and writes no assignment row. | `Assignment_WhenRefused_WritesNoAssignment` |
| FR-ELG-05 | An expired document between assignment and trip start blocks the start with the same contract and leaves the trip in its previous state. | `TripStart_WhenDocumentExpiredAfterAssignment_IsRefused` |
| FR-ELG-06 | There is no fleet-manager override of an expiry block in v1. | `Assignment_WhenRefused_WritesNoAssignment` |
| FR-ELG-07 | The same decision is returned whether the server clock is in UTC or Dhaka; the boundary is always evaluated in Asia/Dhaka. | `Eligibility_WhenServerInUtc_EvaluatesInDhaka` |

### 6.5 Assignments and trips

| ID | Requirement | Verification |
|---|---|---|
| FR-ASG-01 | A fleet manager creates an assignment for a trip, driver and vehicle in the same company. Exactly one active assignment exists per trip. | `Assignment_WhenCreated_StoresEligibilitySnapshot` |
| FR-ASG-02 | Assignment stores an eligibility snapshot with the checked instant, documents, statuses and the decision. | `Assignment_WhenCreated_StoresEligibilitySnapshot` |
| FR-ASG-03 | Trip status follows planned, assigned, in progress, completed or cancelled. An invalid transition returns 409 and changes nothing. | `Trip_WhenInvalidTransition_ReturnsConflict` |
| FR-ASG-04 | Cancelling an assignment is audited and does not delete history. | `Assignment_WhenCancelled_KeepsHistory` |
| FR-ASG-05 | A driver, vehicle or trip outside the caller's company returns 404. | `Assignment_WhenDriverOrVehicleOtherTenant_ReturnsNotFound` |
| FR-ASG-06 | Trips may be planned on any calendar day; the Friday and Saturday weekend governs working-day deadlines and letter dispatch, not the right to operate a truck. | `Trip_WhenPlannedOnWeekend_IsAllowed` |

### 6.6 Mobile API and idempotency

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

### 6.7 Template requirements

| ID | Requirement | Verification |
|---|---|---|
| FR-TPL-01 | Templates are plain text stored in the database with code, language, version, subject template, body template, approval status and approval actor. | `TemplateRender_WhenEnglishAndBangla_RendersBoth` |
| FR-TPL-02 | Placeholders use double braces, for example `{{DriverName}}` and `{{ExpiryDate}}`, and are checked against a per-event whitelist. An unknown placeholder fails validation and names itself. | `TemplateRender_WhenPlaceholderUnknown_FailsWithoutLetter` |
| FR-TPL-03 | Rendering only substitutes looked-up values. Nothing is evaluated, compiled or executed. A template containing a script element is preserved as text and encoded in any HTML view. | `TemplateRender_WhenScriptContent_IsEncodedNotExecuted` |
| FR-TPL-04 | A missing value at render writes no letter and reports the failure. There is no silent empty substitution for a required placeholder. | `TemplateRender_WhenValueMissing_FailsWithoutLetter` |
| FR-TPL-05 | English and Bangla templates with the same placeholder set both render completely. Bangla text round-trips as UTF-8 without transliteration. | `TemplateRender_WhenEnglishAndBangla_RendersBoth` |
| FR-TPL-06 | A rule can publish only when one template family holds approved English and Bangla templates with the same placeholder set. An unapproved, missing or single-language family blocks publish. English-only and Bangla-only rules are out of scope in v1. | `RulePublish_WhenBanglaTemplateMissing_IsRefused`; `RulePublish_WhenEnglishTemplateMissing_IsRefused` |

### 6.8 Rules as data

| ID | Requirement | Verification |
|---|---|---|
| FR-RUL-01 | A rule carries name, event, document type, direction, offset in days, template code, cool-down in days, recipient roles, a fixed driver-preferred language policy and enabled flag. Every rule requires approved English and Bangla templates of one template family; an English-only or Bangla-only rule is out of scope in v1. Warning rules use document type None. Events are licence expiry, registration expiry, insurance expiry and warning. | `Rule_WhenDraftValid_IsSaved` |
| FR-RUL-02 | A draft rule can be saved and edited. A separate validation call returns every error at once: required fields, offset 0 to 180, cool-down 1 to 365, approved English and Bangla templates of one family, whitelisted placeholders and known recipient roles. | `Rule_WhenDraftInvalid_ReturnsAllErrorsAtOnce` |
| FR-RUL-03 | Publishing requires the HR officer role, re-runs validation, runs conflict detection and creates an immutable version. A published rule cannot be edited; a change creates version n+1. | `Rule_WhenPublished_IsImmutableAndNewVersionIncrements` |
| FR-RUL-04 | The conflict key is company, event, document type, template code and language. Every rule reserves both the English key and the Bangla key, so a rule with either language already taken cannot publish. Warning rules use document type None so no key contains a null. A second published rule sharing a key returns 409 and names the existing rule. | `RulePublish_WhenConflictKeyExists_ReturnsConflict` |
| FR-RUL-05 | A published rule can be disabled with a reason. Disable is audited, stops future evaluation and preserves history. | `Rule_WhenDisabled_StopsEvaluationAndAudits` |
| FR-RUL-06 | The rule's fire date is expiry date plus or minus the offset in Dhaka. It fires once when the fire date has arrived and no letter exists for that rule lineage and subject reference. A missed day is caught up once. A Friday or Saturday fire date dispatches on the next working day. The cool-down in FR-LTR-03 is the second guard. | `RuleEvaluation_WhenJobMissesFireDate_SendsOnceOnNextRun` |

### 6.9 Letters and delivery

| ID | Requirement | Verification |
|---|---|---|
| FR-LTR-01 | A letter is rendered in the driver's preferred language, stores the template version, data snapshot, subject and body, and is immutable after issue. | `Letter_WhenIssued_StoresRenderedBodyBeforeSend` |
| FR-LTR-02 | A letter is stored before any send attempt. A later template change does not alter a past letter. | `Letter_WhenTemplateChangesAfterIssue_KeepsOriginalBody` |
| FR-LTR-03 | A second letter for the same cool-down key, meaning company, driver, letter event and subject reference, inside the cool-down is suppressed with a reason and a lift date, regardless of rule lineage, template wording or rule version. The subject reference is `DocumentType:DocumentNumber:IssueDate`, never a database row id, so a renewed document creates a new reference and may issue immediately, while a corrected re-record of the same document does not. | `RuleEvaluation_WhenLetterInsideCoolDown_IsSuppressed`; `RuleEvaluation_WhenDocumentRerecordedWithSameBusinessKey_DoesNotCreateNewEpisode` |
| FR-LTR-04 | The outbox row is written in the same transaction as the letter and holds the full recipient and body. | `Outbox_WhenDeliveryFails_RetriesThenDeadLetters` |
| FR-LTR-05 | Delivery retries at 1, 5, 15 and 60 minutes and then 6 hours, with a configurable maximum of 5 attempts by default. After the maximum the message is dead-lettered, visible with its last error and resendable. | `Outbox_WhenDeadLettered_IsVisibleAndResendable` |
| FR-LTR-06 | Letters are one per episode. The exact-rule unique key of company, driver, rule lineage and subject reference is the primary duplicate guard; the cool-down key of company, driver, letter event and subject reference is the second guard and spans rule versions. | `RuleEvaluation_WhenEvaluatedTenTimesOnFireDate_CreatesOneLetter` |

### 6.10 Dry run

| ID | Requirement | Verification |
|---|---|---|
| FR-DRY-01 | HR runs a published rule over a date range, optionally narrowed by driver or vehicle. The dry run uses the same evaluation engine as the live path. | `DryRun_WhenComparedToLive_Agrees` |
| FR-DRY-02 | The result lists each candidate with would-send, language, reason, template, fire date, and suppression reason and lift date where applicable. | `DryRun_WhenSuppressed_ShowsReasonAndLiftDate` |
| FR-DRY-03 | The summary counts would-send, suppressed and skipped in plain language. | `DryRun_WhenRun_WritesNoLetterOutboxOrAttempt` |
| FR-DRY-04 | A dry run writes no letter, outbox, suppression or delivery-attempt row and sends no email. Read-only request logging is not a business write. | `DryRun_WhenRun_WritesNoLetterOutboxOrAttempt` |

### 6.11 API, search, paging and time

| ID | Requirement | Verification |
|---|---|---|
| FR-API-01 | Errors use RFC 9457 problem details with a stable `code`, a human sentence, a correlation id and, for validation, a field map. The status codes 400, 401, 403, 404, 409 and 422 are distinct and carry no stack trace. | `Error_WhenValidationFails_Returns422NamingFields` |
| FR-API-02 | List endpoints accept `page`, `pageSize` (default 20, maximum 100), `sort` from an allowlist and `filter`. Paging is stable and capped. | `List_WhenPageSizeAbove100_IsCapped` |
| FR-API-03 | Search matches Bangla and English driver names, vehicle registrations and document numbers. Bangla is stored as Unicode and searched without transliteration. | `Search_WhenBanglaOrEnglish_ReturnsMatches` |
| FR-API-04 | Every instant is stored as UTC `datetime2(3)` and returned as ISO 8601 UTC plus a Dhaka display value at +06:00. Business dates use `yyyy-MM-dd`. | `Time_WhenStored_IsUtcAndReturnedWithDhakaDisplay` |
| FR-API-05 | The OpenAPI contract is committed at `docs/api/openapi.yaml`, includes request and response examples and matches every route the code exposes. | `OpenApi_WhenComparedToRoutes_MatchesEveryEndpoint` |
| FR-API-06 | `X-Correlation-Id` is accepted or generated, echoed on the response and written to logs and audit. | `Error_WhenConflict_Returns409StableCode` |
| FR-API-07 | A foreign or out-of-scope identifier returns 404 with a generic body and no existence leak. | `Error_WhenNotFound_Returns404WithoutLeak` |

### 6.12 Console, operations and seed

| ID | Requirement | Verification |
|---|---|---|
| FR-CON-01 | The Angular console has ten routed screens, one route guard, one role-based menu and one HTTP interceptor for token refresh. The ten screens are sign-in (FR-AUTH-06), users (FR-CON-03), vehicles (FR-CON-04), drivers (FR-CON-05), documents (FR-CON-06), dispatch (FR-CON-07), rules (FR-CON-08), dry run (FR-CON-09), letters (FR-CON-10) and dashboard (FR-CON-11). It holds no business rule; it displays API decisions and errors. | `Ui_SignIn_ShowsRoleHome`; `Ui_Menu_ShowsOnlyPermittedActions` |
| FR-CON-02 | Screens use real labels, keyboard reachability, a phone layout and one visual style. Bangla renders without transliteration. | `Ui_BanglaText_RendersWithoutTransliteration` |
| FR-OPS-01 | `make install` and `make run` start SQL Server and the API from a clean clone. `make test` runs unit, API and Playwright suites and writes coverage. | `Build_WhenCleanClone_RunsWithOneCommand` |
| FR-OPS-02 | Schema changes ship as EF Core migrations that apply to an empty and an existing database. The seed is idempotent. | `Seed_WhenDatabaseEmpty_IsIdempotent` |
| FR-OPS-03 | Health endpoints `/health/live` and `/health/ready` report process and database readiness. | `Build_WhenCleanClone_RunsWithOneCommand` |
| FR-OPS-04 | No secret is committed. `.env.example` lists every setting with a placeholder; `.env` is ignored. | `SecretScan_WhenHistoryScanned_FindsNoSecret` |

#### 6.12.1 The ten console screens

One requirement per screen. Each row states the roles that may open the screen,
the operations it offers, the graded behaviour it demonstrates and the named
Playwright test that proves it. A screen never recomputes a business decision.

| ID | Screen | Roles | Operations | Graded behaviour demonstrated | Named test |
|---|---|---|---|---|---|
| FR-AUTH-06 | Sign-in | All staff roles, including the platform administrator | Email and password; field errors that do not reveal whether an email exists; lockout message with remaining time after five failures; deactivated-account message; tokens held in memory; one silent refresh on 401, then return to sign-in with a reason; success opens the role home, meaning users for a company administrator and dashboard for a fleet manager, HR officer or platform administrator. A driver account is told to use the mobile API. Keyboard operable; no token in local storage. | 03, through role-scoped navigation and tenant-carrying tokens | `Ui_SignIn_WhenLockedOut_ShowsLockoutMessage` (QA-147); `Ui_SignIn_WhenDeactivated_ShowsMessage` |
| FR-CON-03 | Users | Company administrator; platform administrator | List and filter; create; edit role; deactivate; reactivate; read the `SELF_DEACTIVATION_FORBIDDEN` and `LAST_COMPANY_ADMIN` refusals inline; no password reset in v1 | 03, every user belongs to one company | `Ui_Users_CreatesEditsDeactivatesReactivates` (QA-150) |
| FR-CON-04 | Vehicles | Fleet manager | List; detail; create; edit; read document status for registration and insurance | 01, an expiring vehicle is visible before dispatch | `Ui_Vehicles_ShowsDocumentStatus` (QA-151) |
| FR-CON-05 | Drivers | Fleet manager; HR officer reads | List; detail; create; edit; read licence status, preferred language and both names in Bangla and English | 01 and 04, licence state drives eligibility and language drives the letter | `Ui_Drivers_ShowsLicenceStatusAndLanguage` (QA-152) |
| FR-CON-06 | Documents | Fleet manager | Record a licence, registration or insurance; read active and superseded documents; show the 422 field map for an invalid date | 01, invalid and expiring documents | `Ui_Documents_RecordsAndShowsSuperseded` (QA-153) |
| FR-CON-07 | Dispatch | Fleet manager | Choose trip, driver and vehicle; create assignment; read the 409 `DOCUMENT_EXPIRED` refusal inline with document type, expiry and checked instant | 01, assignment refused on an expired or invalid document | `Ui_Assignment_ShowsRefusalInline` (QA-154) |
| FR-CON-08 | Rules | HR officer | List; editor; validate; publish; disable with a reason; version history; read the conflict refusal and the missing-language refusal | 04, rules as data | `Ui_Rules_ValidatesPublishesAndDisables` (QA-155) |
| FR-CON-09 | Dry run | HR officer | Choose a published rule and a date range; read would-send, suppressed and skipped, with lift dates; confirm that nothing was sent | 05, a dry run sends nothing | `Ui_DryRun_ShowsWouldSendAndSuppressed` (QA-156) |
| FR-CON-10 | Letters | HR officer | List; detail; rendered body in the driver's language; template version; delivery attempts; dead-letter last error; resend | 04 delivery and 06 safe text rendering | `Ui_Letters_ShowsBodyAndResends` (QA-157) |
| FR-CON-11 | Dashboard | Fleet manager; HR officer; platform administrator after an audited tenant switch | Expiring documents, pending letters, dead letters and simple counts | 01 and 04 at a glance | `Ui_Dashboard_ShowsExpiringPendingAndDeadLetters` (QA-158) |

## 7. Non-functional requirements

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

## 8. Constraints and assumptions

### 8.1 Constraints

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

### 8.2 Assumptions

- Acme has 80 trucks, 110 drivers, three client companies and one depot.
- Drivers have a phone client supplied elsewhere; this project exposes the API
  only.
- Email is delivered through an SMTP relay or a local capture server in tests.
- The three client companies are seeded with mixed Bangla and English drivers.
- There is no statutory retention period in scope; all records are retained in
  this release.
- A letter's subject reference is the stable business key defined in section 5.
  It is never a database row id.
- A driver uses the mobile API, not the console; the console serves the four
  staff roles and the platform administrator.

## 9. Open questions and resolutions

The brief leaves three points open. Each maps to one SRS decision, which states
the choice, the reason and the consequence.

| Open point | Resolution | SRS decision |
|---|---|---|
| What "expires today" means | Valid through 23:59:59.999 Dhaka on the expiry date and expired at the next Dhaka midnight. Invalid means a missing or unparseable expiry, an expiry not after the issue date, or a future issue date; a future expiry is valid | D-01 |
| How a rule is written, validated and kept from clashing | Versioned data, validate-all-errors, approved English and Bangla templates for every rule, a conflict key reserved in both languages, warning rules with document type None, and an immutable published version. D-04 supplies the exact fire date and the weekend shift | D-02 |
| Cool-down length and what counts as the same letter | 30 days default, 1 to 365, counted across rule versions on company, driver, letter event and subject reference. The subject reference is DocumentType:DocumentNumber:IssueDate, not a row id; the exact-rule unique key remains the primary duplicate guard | D-03 |

The remaining open items in the working baseline are closed here:

| Item | Resolution |
|---|---|
| Console depth | Ten screens, no dispatch board |
| Console screen access | One requirement per screen in 6.12.1 |
| Override of an expiry block | Not permitted in v1 |
| Password reset | Deferred to a later release |
| PDF letters | Not in this release; rendered body plus print HTML |
| Seed companies and languages | Three companies, mixed Bangla and English |
| Repository visibility and starter | Public repository, starter `.gitignore` retained |

## 10. Traceability

| Brief item | Business requirement | Functional requirements | Epic | Stories | QA | Primary tests |
|---|---|---|---|---|---|---|
| 01 Expired documents block | BR-01, BR-02, BR-03 | FR-ELG-01 to FR-ELG-07, FR-FLT-04 to FR-FLT-06, FR-ASG-01, FR-ASG-02 | EP-04, EP-05 | US-09, US-10, US-11 | QA-040 to QA-054 | `Eligibility_WhenDocumentExpiresTodayDhaka_IsValid`, `Eligibility_WhenDocumentExpiredAtMidnightDhaka_IsBlocked`, `Assignment_WhenRefused_WritesNoAssignment`, `TripStart_WhenDocumentExpiredAfterAssignment_IsRefused` |
| 02 Versioned mobile API, retry safe | BR-04 | FR-MOB-01 to FR-MOB-08 | EP-06 | US-12, US-13, US-14, US-15 | QA-060 to QA-068 | `TripStart_WhenSameKeyRepeated_ReturnsOriginalResponse`, `TripStart_WhenSameKeyDifferentBody_ReturnsConflict`, `Mobile_WhenUnknownVersion_ReturnsNotFound` |
| 03 No data crossing companies | BR-05 | FR-TEN-01 to FR-TEN-05, FR-SCP-01 to FR-SCP-03 | EP-02 | US-03, US-04, US-05 | QA-020 to QA-026 | `VehicleRead_WhenOtherTenant_ReturnsNotFound`, `Driver_WhenReadsAnotherDriversTrip_ReturnsNotFound` |
| 04 Rules as data, one letter per cool-down, driver language, retry | BR-06, BR-07, BR-08, BR-09 | FR-RUL-01 to FR-RUL-06, FR-TPL-01 to FR-TPL-06, FR-LTR-01 to FR-LTR-06 | EP-07 | US-16, US-17, US-18, US-19, US-20, US-21 | QA-070 to QA-102 | `RuleEvaluation_WhenLetterInsideCoolDown_IsSuppressed`, `RuleEvaluation_WhenSubjectReferenceChanges_SendsNewLetterInsideCoolDown`, `Outbox_WhenDeliveryFails_RetriesThenDeadLetters` |
| 05 Dry run sends nothing | BR-10 | FR-DRY-01 to FR-DRY-04 | EP-08 | US-22 | QA-090 to QA-094 | `DryRun_WhenRun_WritesNoLetterOutboxOrAttempt`, `DryRun_WhenComparedToLive_Agrees` |
| 06 Templates are text, never code | BR-11 | FR-TPL-01 to FR-TPL-06 | EP-07 | US-18 | QA-078 to QA-082 | `TemplateRender_WhenPlaceholderUnknown_FailsWithoutLetter`, `TemplateRender_WhenScriptContent_IsEncodedNotExecuted` |

### 10.1 Access and console trace

| Requirement | Screen | Supports brief item | QA checkpoint |
|---|---|---|---|
| FR-AUTH-06 | Sign-in | 03, and every item through the console | QA-147 |
| FR-AUTH-07 | Users | 03 | QA-148 |
| FR-AUTH-08 | Users | 03 | QA-149 |
| FR-CON-03 | Users | 03 | QA-150 |
| FR-CON-04 | Vehicles | 01 | QA-151 |
| FR-CON-05 | Drivers | 01, 04 | QA-152 |
| FR-CON-06 | Documents | 01 | QA-153 |
| FR-CON-07 | Dispatch | 01 | QA-154 |
| FR-CON-08 | Rules | 04 | QA-155 |
| FR-CON-09 | Dry run | 05 | QA-156 |
| FR-CON-10 | Letters | 04, 06 | QA-157 |
| FR-CON-11 | Dashboard | 01, 04 | QA-158 |

QA-147 to QA-158 are reserved for the requirements added in this revision. The
full story-level trace is in `epics.md`, `user-stories.md` and
`qa-checkpoints.md`. The design trace is in
`application-design/architecture.md`.

## 11. Verification summary

| Level | Scope | Tool |
|---|---|---|
| Unit | Dhaka boundaries, eligibility arithmetic, cool-down and subject-reference keys, conflict key, validation, renderer, fire date and working-day shift | xUnit |
| Integration | Query filters, row-level security, outbox retry, idempotency store, migrations and seed against real SQL Server | xUnit with SQL Server |
| API | Every endpoint with valid and invalid input, 401, 403, 404, 409, 422, paging and the two user-administration guards | WebApplicationFactory |
| Security | Cross-tenant reads and writes on every route, injection, template abuse, lockout | xUnit API suite |
| UI | Sign-in and lockout, user list, create, edit role, deactivate and reactivate, the two guards, all ten screens, assignment refusal, dry run, Bangla rendering | Playwright |
| Build | Clean clone, one-command start, migrations, seed, coverage and lint | Make targets and CI |

A requirement without a named passing test is not complete. The twelve
requirements added in this revision each name a test and a QA checkpoint in
6.1, 6.12.1 and 10.1.

## 12. Revision note

**2026-12-13.** Version 1.1 applies the SRS decision correction and closes three
gaps found in review.

- **D-01.** A future expiry is valid. Invalid means a missing or unparseable
  expiry, an expiry that is not after the issue date, or an issue date in the
  future. FR-FLT-04 and FR-FLT-06 now reject an invalid date at write with 422;
  FR-ELG-03 still blocks it at eligibility for legacy rows.
- **D-02.** Every letter rule requires approved English and Bangla templates of
  one family. English-only and Bangla-only rules are out of scope in v1, and
  warning rules use document type None. FR-TPL-06, FR-RUL-01 and FR-RUL-04 state
  this without qualification.
- **D-03.** The subject reference is DocumentType:DocumentNumber:IssueDate, never
  a database row id. The cool-down is keyed on company, driver, letter event and
  subject reference across rule versions. The exact-rule unique key remains the
  primary duplicate guard. Section 5 defines every term; FR-LTR-03 and FR-LTR-06
  use it.

The revision also adds the definitions block, the sign-in screen contract, the
two user-administration guards and one requirement for each of the ten console
screens. FR-TEN-05 adds platform-admin tenant creation and listing. No
requirement identifier was renumbered or retired.

## 13. Approval

| Gate | Approver | Date | Evidence |
|---|---|---|---|
| Requirements Analysis | Fuad Hasan, under the initial standing instruction to run inception | 2026-12-11 | `aidlc-docs/audit.md` |
| Decision correction | Fuad Hasan, requested on his behalf | 2026-12-13 | `aidlc-docs/inception/requirements/srs.md` |

BMAD agent: Mary


## 22. Version 1.2 - Gap remediation requirements

These requirements close the gap between the SRS decisions and the shipped build.
Each one is traced to a story and a named test in
`aidlc-docs/inception/plans/requirements-traceability.md`.

| ID | Requirement | Named test |
|---|---|---|
| FR-HR-15 | A background evaluator runs every published rule once per Dhaka day and performs one catch-up run over the missed days after downtime. Runs are idempotent. | `RuleEvaluation_WhenWorkerRunsTwiceInADay_IssuesOneLetter`, `RuleEvaluation_WhenWorkerMissesDays_CatchesUpOnce` |
| FR-HR-16 | A warning episode is recorded for a driver with a reason; a published warning rule issues one letter per episode in the driver's language. | `Warning_WhenCreatedAndRuleRun_IssuesOneLetter`, `Warning_WhenRunTwice_DoesNotDuplicate` |
| FR-HR-17 | A published rule is immutable; a change creates version n+1 with the same rule lineage, and every earlier version stays readable. | `Rule_WhenPublished_IsImmutableAndNewVersionIncrements`, `Rule_WhenNewVersionPublished_OldVersionRemainsReadable` |
| FR-HR-18 | The console edits a draft rule, revalidates it and saves it without a release. | `Ui_Rules_EditsDraftAndRevalidates` |
| FR-HR-19 | The console runs a published rule and shows issued, suppressed and skipped counts. | `Ui_Rules_RunsPublishedRule` |
| FR-HR-20 | A letter has a print-friendly HTML view containing the rendered subject and body. | `Letter_WhenPrintRequested_ReturnsHtml` |
| FR-HR-21 | Letter status follows delivery: queued, sent, failed, dead-letter, and the list and detail expose it. | `Outbox_WhenDeliveryFails_MarksLetterDeadLetter`, `Outbox_WhenDeliverySucceeds_MarksLetterSent` |
| FR-HR-22 | Delivery recipients come from the rule's recipient roles; each role receives one outbox row. | `RuleRun_WhenMultipleRecipients_QueuesOneRowPerRole` |
| FR-HR-23 | Disabling a rule requires a reason, stores it and audits it. | `Rule_WhenDisabledWithReason_StoresReason` |
| FR-HR-24 | A live rule run is bounded to today; a future range is refused. | `RuleRun_WhenFutureRange_Returns422` |
| FR-HR-25 | The console manages templates: list, create a new language version and approve. | `Ui_Templates_CreatesAndApproves` |
| FR-HR-26 | The dashboard lists expiring documents, pending letters and dead letters, not only totals. | `Ui_Dashboard_ShowsExpiringPendingAndDeadLetters` |
| FR-HR-27 | A local SMTP sink lets the one-command start demonstrate delivery, retry and dead-letter. | `compose config` and the live check |
| FR-HR-28 | Outbox maximum attempts come from configuration. | `Outbox_WhenMaxAttemptsConfigured_UsesIt` |
| FR-Q-01 | An assignment whose planned start is after the document expiry is refused with 409 and writes no assignment. | `Assignment_WhenPlannedStartAfterExpiry_IsRefused` |
| FR-Q-02 | A template render failure is a controlled 409, never a 500, and writes no letter. | `RuleRun_WhenTemplatePlaceholderUnknown_Returns409` |
| FR-Q-03 | The audit row is written in the same transaction as the business change. | `Audit_WhenBusinessChangeFails_IsNotWritten` |
| FR-Q-04 | An idempotent refusal replays the stored problem body exactly. | `TripStart_WhenRefusedAndRetried_ReturnsSameProblemBody` |
| FR-Q-05 | SQL Server row-level security enforces the tenant boundary in addition to the EF filter. | `Tenancy_WhenSessionContextMissing_ReturnsNoRows` |
| FR-Q-06 | Console line coverage is at least 65 percent. | `npm test -- --coverage` |
| FR-Q-07 | No angle-bracket placeholder remains in `aidlc-docs/`. | `docs audit` |
| FR-Q-08 | Seed passwords are configuration, not source literals. | `Seed_WhenConfigurationMissing_UsesNoStaticPassword` |

## 23. Revision history

- **2026-12-14.** Version 1.2 adds the gap-remediation requirements FR-HR-15 to
  FR-HR-28 and FR-Q-01 to FR-Q-08 after auditing the build against the SRS.
