# Product Requirements Document

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Document:** Product Requirements Document
**Version:** 1.1
**Date:** 2026-12-13
**Status:** Approved for design
**Owner:** Fuad Hasan, learner
**Product owner:** Operations Director, Acme Logistics
**Baseline:** `docs/hr-question-paper-project-3.md`, `docs/project-3-scope-decisions.md` and `aidlc-docs/inception/requirements/srs.md`

## 1. Product vision

Acme Logistics should be able to put a safe truck on the road, prove why it was
safe, and tell a driver in their own language when a document is about to
expire, without a software release for every letter rule.

The product is an API-first fleet and HR service:

- The API is the product. A phone can show its errors as they are.
- One call gives a driver one screen.
- Safety decisions are made on the server, in Dhaka time, and cannot be
  overridden from the console.
- HR owns the letter rules. The system owns the duplicate protection, the
  language choice, the delivery retry and the audit trail.
- No client company can see or touch another company's data.

## 2. Corrected decisions

These three decisions bind the product. Every feature and journey below uses
them without restating the full contract.

| ID | Decision | Consequence for the product |
|---|---|---|
| D-01 | A future expiry is valid. Invalid means a missing or unparseable expiry, an expiry not after the issue date, or a future issue date. | An expired or invalid document blocks assignment and trip start; a future expiry never blocks. A bad date is rejected at write and fails closed at eligibility. |
| D-02 | Every letter rule requires approved English and Bangla templates. English-only and Bangla-only rules are out of scope in v1. Warning rules use document type None. | A rule cannot publish with one language, so no driver receives a letter in a language they do not read. |
| D-03 | The subject reference is DocumentType:DocumentNumber:IssueDate, not a database row id. The cool-down is keyed on driver, letter event and subject reference across rule versions. The exact-rule unique key remains the primary duplicate guard. | A renewal may issue immediately; a re-record of the same document does not; a republished rule does not reset the clock. |

## 3. Target users and problems

| User | Problem today | Product answer |
|---|---|---|
| Fleet manager | Paper expiry files; a truck leaves and is stopped; no clear reason at the desk | Dispatch form shows a 409 refusal naming the document, expiry and checked instant |
| HR officer | Handwritten, late, doubled, English-only letters; every change needs a release | Rule editor, validation, publish, dry run, bilingual letters, delivery history |
| Driver | Weak signal; duplicate trips; English-only letters; too many screens | One-call day endpoint; idempotent start and complete; Bangla letters |
| Company administrator | Shared logins; no view of who changed what | User administration with roles, deactivation, reactivation and audit |
| Platform administrator | Onboarding, health and cross-company support are manual | Company creation by API, health endpoints, explicit audited tenant switch |
| Assessor | Needs to call each graded behaviour and read the evidence | Swagger with examples, seed data, named tests, OpenAPI, coverage |

## 4. Product principles

1. **Safe by default.** A missing or invalid document blocks. There is no
   override in v1.
2. **Server decides.** Eligibility, conflict, cool-down and language are server
   decisions. The console displays them and never recomputes them.
3. **One call per screen.** The mobile day endpoint returns everything a driver
   needs for today.
4. **Retry is a first-class case.** Every mobile write is idempotent; every
   letter send is queued, retried and dead-lettered.
5. **Data is owned.** A record belongs to one client company, and the company
   comes from the token.
6. **Text is text.** Templates are data, not code.
7. **Plain language.** Errors and dry-run results are readable by a dispatcher
   or HR officer, not only by a developer.
8. **Bilingual by design.** Bangla and English are equal in names, letters and
   search, and every rule carries both languages.
9. **No silent duplicate.** One letter per episode, guarded first by the
   exact-rule unique key and second by the cool-down key.

## 5. Roles

The console serves four staff roles. The driver is not a console role; the
driver surface is the versioned mobile API described in section 9.

| Role | Home screen | Primary job |
|---|---|---|
| Platform administrator | Dashboard | Onboard companies, support, switch tenant explicitly |
| Company administrator | Users | Manage people, roles, deactivation and reactivation |
| Fleet manager | Dashboard | Keep documents current, assign safe trips |
| HR officer | Dashboard | Author rules, dry-run, follow delivery |

## 6. Features

| ID | Feature | Description | Requirements |
|---|---|---|---|
| F-01 | Sign-in and session | Email and password, hashed storage, lockout, JWT and refresh, and the console sign-in contract: lockout message, deactivated message, silent refresh and role home | FR-AUTH-01 to FR-AUTH-03, FR-AUTH-06 |
| F-02 | User administration | List, create, edit role, deactivate and reactivate; fixed roles; company scope; no self-deactivation; at least one active company administrator | FR-AUTH-04, FR-AUTH-05, FR-AUTH-07, FR-AUTH-08 |
| F-03 | Tenant isolation | Token company, query filter, row-level security, 404 outside | FR-TEN-01 to FR-TEN-04, FR-SCP-01 to FR-SCP-03 |
| F-04 | Audit | Append-only trail with before and after values | FR-AUD-01 to FR-AUD-03 |
| F-05 | Fleet master data | Vehicles and drivers, bilingual names, active flags | FR-FLT-01 to FR-FLT-03 |
| F-06 | Documents | Licence, registration, insurance, renewal and status; a bad date is rejected at write (D-01) | FR-FLT-04 to FR-FLT-06 (D-01) |
| F-07 | Eligibility gate | Dhaka-time check at assignment and trip start | FR-ELG-01 to FR-ELG-07 |
| F-08 | Dispatch | Create, cancel and inspect assignments and trips | FR-ASG-01 to FR-ASG-06 |
| F-09 | Mobile day | One-call driver payload for today | FR-MOB-06 |
| F-10 | Mobile trips | Versioned start and complete with idempotency | FR-MOB-01 to FR-MOB-05, FR-MOB-07, FR-MOB-08 |
| F-11 | Templates | Plain-text, approved, whitelist placeholders; one family holds English and Bangla (D-02) | FR-TPL-01 to FR-TPL-06 (D-02) |
| F-12 | Rules | Draft, validate, publish, version, disable; both approved languages before publish (D-02); fire date is evaluated in F-13 | FR-RUL-01 to FR-RUL-05 (D-02) |
| F-13 | Letters | Fire-date evaluation, cool-down and rendered record; the subject reference is a business key (D-03) | FR-RUL-06, FR-LTR-01 to FR-LTR-03, FR-LTR-06 (D-03) |
| F-14 | Delivery | Outbox, retry, dead-letter, resend | FR-LTR-04, FR-LTR-05 |
| F-15 | Dry run | Read-only preview over the live engine | FR-DRY-01 to FR-DRY-04 |
| F-16 | Search and paging | Bangla and English search, capped pages | FR-API-02, FR-API-03 |
| F-17 | Console | Ten screens, one requirement each, no business rules | FR-CON-01 to FR-CON-11 |
| F-18 | Contract and operations | Problem details, OpenAPI, health, migrations, seed | FR-API-01, FR-API-04 to FR-API-07, FR-OPS-01 to FR-OPS-04 |

## 7. User journeys

### 7.1 A safe dispatch

1. The fleet manager signs in and opens Dispatch.
2. They choose a trip, a driver and a truck.
3. The console calls `POST /api/v1/assignments`.
4. The API resolves the company from the token, converts the planned start to
   Dhaka and loads the active licence, registration and insurance.
5. All three are valid under D-01. The API writes the assignment, its
   eligibility snapshot and the audit row in one transaction and returns 201.
6. The dispatcher sees the assignment and the snapshot.

### 7.2 A refused dispatch

1. The insurance expired yesterday in Dhaka, or its issue date is in the future.
2. The API returns 409 `DOCUMENT_EXPIRED` with the document type, expiry date
   where one exists, and checked instant.
3. The console shows the refusal inline. No assignment row exists.
4. The dispatcher sends the truck to the insurer, not to the client.

### 7.3 A weak-signal trip start

1. The driver opens Today. One call returns today's assignment, truck and
   document warnings.
2. The driver taps Start. The phone sends an `Idempotency-Key`.
3. The signal drops after the server commits. The phone retries with the same
   key and body.
4. The server replays the stored response. The trip is still one trip.
5. A different body with the same key returns 409 and changes nothing.

### 7.4 HR changes a rule

1. HR drafts a rule: insurance expiry, 14 days before, template
   `INSURANCE_WARNING`, cool-down 30 days, recipients driver and fleet manager.
2. Validation returns every error at once. HR fixes the missing Bangla template
   and validates again; both languages must be approved before publish (D-02).
3. Publish re-validates and checks the per-language conflict key. A clashing
   rule returns 409 and names it.
4. Publish creates version 1. The rule is immutable.
5. HR changes the wording. A new version 2 is created; version 1 stays readable.

### 7.5 A dry run

1. HR chooses the rule and the next 30 days.
2. The API evaluates the same predicate as the live path and returns candidates
   with would-send, language, fire date, reason and suppression.
3. HR sees one suppressed candidate with a lift date and one ready candidate.
4. No letter, outbox, suppression or attempt row is written. No email is sent.

### 7.6 A failed delivery

1. The rule fires for policy P-100. The letter is rendered in Bangla and stored.
   Its subject reference is keyed on document type, document number and issue
   date (D-03), not the database row.
2. The outbox row is written in the same transaction.
3. SMTP is down. The dispatcher retries at 1, 5, 15 and 60 minutes and then 6
   hours.
4. The fifth failure dead-letters the message. HR sees it with the last error and
   resends after the relay is fixed.

### 7.7 First-day administration

1. The company administrator signs in for the first time and lands on Users.
2. They create a user with the HR officer role. The API returns 201 and writes an
   audit row.
3. They try to deactivate their own account. The API returns 409
   `SELF_DEACTIVATION_FORBIDDEN` and changes nothing.
4. They try to deactivate the last active company administrator. The API returns
   409 `LAST_COMPANY_ADMIN` and changes nothing.
5. They deactivate an HR officer, then reactivate the account. Sign-in is blocked
   and then restored, and both changes are audited.

## 8. Console screens

Ten routed screens and no dispatch board. Each screen displays API decisions; it
never recomputes one.

| Screen | Requirement | Roles | Main actions | API calls |
|---|---|---|---|---|
| Sign in | FR-AUTH-06 | All staff roles, including the platform administrator | Email, password, lockout message, deactivated message, silent refresh, role home | `POST /api/v1/auth/login` |
| Users | FR-CON-03 | Company administrator; platform administrator | List, create, edit role, deactivate, reactivate, the two guard refusals | `/api/v1/users` |
| Vehicles | FR-CON-04 | Fleet manager | List, detail, create, edit, document status | `/api/v1/vehicles` |
| Drivers | FR-CON-05 | Fleet manager; HR officer reads | List, detail, create, edit, language, licence status | `/api/v1/drivers` |
| Documents | FR-CON-06 | Fleet manager | Record, renew, see active and superseded, 422 field map for a bad date | `/api/v1/documents` |
| Dispatch | FR-CON-07 | Fleet manager | Choose trip, driver, truck; read refusal inline | `/api/v1/assignments` |
| Rules | FR-CON-08 | HR officer | List, editor, validate, publish, disable, versions, missing-language refusal | `/api/v1/rules` |
| Dry run | FR-CON-09 | HR officer | Choose rule and range; read candidates and counts | `/api/v1/rules/{id}/dry-run` |
| Letters | FR-CON-10 | HR officer | List, detail, rendered body, attempts, resend | `/api/v1/letters` |
| Dashboard | FR-CON-11 | Fleet manager; HR officer; platform administrator after an audited tenant switch | Expiring documents, pending letters, dead letters | Read endpoints |

The console has one route guard, one role-based menu and one token-refresh
interceptor. It has no dispatch board, drag-and-drop, timeline, bulk assignment
or export.

## 9. Mobile API surfaces

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/mobile/v1/me/day` | Profile, today's assignment, trip, vehicle, document warnings and Dhaka date in one call |
| POST | `/api/mobile/v1/trips/{id}/start` | Start an assigned trip, idempotent and eligibility-checked |
| POST | `/api/mobile/v1/trips/{id}/complete` | Complete an in-progress trip, idempotent |
| GET | `/api/mobile/v1/me/letters` | The driver's own letters, paged |
| GET | `/api/mobile/v1/me/letters/{id}` | One own letter, rendered |

Every write requires `Idempotency-Key`. A foreign trip or letter returns 404. An
unknown version segment returns 404.

## 10. Release phases

| Phase | Product outcome | Exit condition |
|---|---|---|
| P0 Foundation | Build, database, seed, sign-in and user administration with the two guards, roles, tenancy, audit | Clean start, both guard refusals and cross-company 404 tests pass |
| P1 Fleet | Vehicles, drivers, documents, status | Records and renewals visible in the console |
| P2 Safety | Eligibility and assignment gate | An expired or invalid document is refused with 409 and no row |
| P3 Mobile | Versioned day, start, complete, idempotency | Ten retries produce one trip |
| P4 Rules | Templates, rule lifecycle, bilingual publish, conflict, version | A rule with approved English and Bangla publishes; a single-language rule and a clash are refused |
| P5 Letters | Evaluation, cool-down, outbox, retry, dead-letter | One letter per episode keyed on DocumentType:DocumentNumber:IssueDate; delivered or visibly dead-lettered |
| P6 Dry run | Read-only preview | Dry run writes nothing and agrees with live evaluation |
| P7 Console | Ten screens and Playwright flows, no dispatch board | 10 of 10 screen requirements have a passing Playwright test; sign-in, guards, refusal and dry run pass in a browser |
| P8 Release | OpenAPI, README, coverage, lint, submission | All gates green |

## 11. Success measures

| Measure | Target |
|---|---|
| Graded behaviours demonstrable in Swagger | 6 of 6 |
| Named tests for acceptance criteria and edge cases | 100 percent |
| API line coverage | At least 80 percent |
| Console line coverage | At least 65 percent |
| Lint findings | 0 |
| Cross-company leakage in the security suite | 0 |
| Duplicate trips in a ten-retry test | 0 |
| Duplicate letters for the same cool-down key, meaning driver, letter event and subject reference across rule versions | 0 |
| Letters in the driver's language | 100 percent |
| Published rules missing a language | 0 |
| Assignments or starts with an invalid document date | 0 |
| Console screens with a passing Playwright test | 10 of 10 |
| Clean clone to running system | Under 15 minutes |
| README and SUBMISSION complete | Yes |

## 12. Out of scope and deferred

A mobile app, GPS, fuel, maintenance, bulk downloads, payroll, attendance,
leave, recruitment, separation and final settlement, PDF output, MFA at launch,
SMS, in-app notifications, client billing, statutory dashboards, a dispatch board
and bulk import.

Password reset and administrator-set passwords are deferred. So are English-only
and Bangla-only rule variants: every rule in v1 is bilingual.

## 13. Assumptions

- The brief's scale is the seed baseline: 80 trucks, 110 drivers, three client
  companies, one depot.
- The phone client is external; this product exposes the API.
- A local SMTP capture server is acceptable for development and tests.
- HR accepts a 30-day default cool-down and can change it per rule.
- HR accepts that a rule cannot publish with one language.
- The operations director accepts no override of an expiry block in v1.
- The repository stays public until results, and only the last commit before the
  deadline is read.

## 14. Traceability

| Product feature | Requirements | Epics | Stories |
|---|---|---|---|
| F-01, F-02 | FR-AUTH-01 to FR-AUTH-08 | EP-01 | US-01, US-02 |
| F-03, F-04 | FR-TEN-01 to FR-TEN-05, FR-AUD-01 to FR-AUD-03 | EP-02 | US-03, US-04, US-05 |
| F-05 | FR-FLT-01 to FR-FLT-03 | EP-03 | US-06, US-07 |
| F-06 | FR-FLT-04 to FR-FLT-06 | EP-04 | US-08, US-10 |
| F-07, F-08 | FR-ELG-01 to FR-ELG-07, FR-ASG-01 to FR-ASG-06 | EP-05 | US-09, US-11 |
| F-09, F-10 | FR-MOB-01 to FR-MOB-08 | EP-06 | US-12, US-13, US-14, US-15 |
| F-11, F-12 | FR-TPL-01 to FR-TPL-06, FR-RUL-01 to FR-RUL-05 | EP-07 | US-16, US-17, US-18 |
| F-13, F-14 | FR-RUL-06, FR-LTR-01 to FR-LTR-06 | EP-07 | US-19, US-20, US-21 |
| F-15 | FR-DRY-01 to FR-DRY-04 | EP-08 | US-22 |
| F-16, F-17, F-18 | FR-API-01 to FR-API-07, FR-CON-01 to FR-CON-11, FR-OPS-01 to FR-OPS-04 | EP-08 | US-23 to US-26 |

## 15. Revision note

**2026-12-13.** Version 1.1 applies the SRS decision correction and closes three
gaps found in review.

- **D-01.** A new decisions block states that a future expiry is valid and names
  the three invalid cases. F-06 and journey 7.2 use it.
- **D-02.** Every published rule requires approved English and Bangla templates;
  single-language rules are out of scope and warning rules use document type
  None. F-11, F-12 and P4 state it.
- **D-03.** The subject reference is DocumentType:DocumentNumber:IssueDate, never
  a row id; the cool-down key spans rule versions and the exact-rule unique key
  is the primary guard. F-13 and P5 state it.

The revision also extends the feature map to FR-AUTH-06 to FR-AUTH-08 and
FR-CON-03 to FR-CON-11, makes the roles table console-only, adds the first-day
administration journey with both guard codes, and adds three success measures.
The release remains ten console screens with no dispatch board. No feature ID
was renumbered or retired.

## 16. Approval

| Gate | Approver | Date |
|---|---|---|
| Product requirements | Fuad Hasan, under the initial standing instruction to run inception | 2026-12-11 |
| Decision correction | Fuad Hasan, requested on his behalf | 2026-12-13 |

BMAD agent: John


## Version 1.2 - Gap remediation product requirements

### F-14 HR automation

| ID | Feature | Requirement | Acceptance |
|---|---|---|---|
| PR-HR-15 | Daily evaluation | Every published rule is evaluated once per Dhaka day, with one catch-up run after downtime | `RuleEvaluation_WhenWorkerMissesDays_CatchesUpOnce` |
| PR-HR-16 | Warning letters | A recorded warning episode produces one letter per episode | `Warning_WhenRunTwice_DoesNotDuplicate` |
| PR-HR-17 | Versioning | Publishing a change creates version n+1; earlier versions remain readable | `Rule_WhenNewVersionPublished_OldVersionRemainsReadable` |
| PR-HR-18 | Print | Each letter has a print-friendly HTML view | `Letter_WhenPrintRequested_ReturnsHtml` |
| PR-HR-19 | Delivery truth | Letter status mirrors the outbox result | `Outbox_WhenDeliveryFails_MarksLetterDeadLetter` |
| PR-HR-20 | Recipients | The rule's recipient roles decide who is queued | `RuleRun_WhenMultipleRecipients_QueuesOneRowPerRole` |

### F-15 Console completion

| ID | Feature | Requirement | Acceptance |
|---|---|---|---|
| PR-HR-21 | Rule editor | Edit a draft, revalidate and save | `Ui_Rules_EditsDraftAndRevalidates` |
| PR-HR-22 | Run action | Run a published rule and read counts | `Ui_Rules_RunsPublishedRule` |
| PR-HR-23 | Templates | Create and approve English and Bangla templates | `Ui_Templates_CreatesAndApproves` |
| PR-HR-24 | Dashboard | Lists for expiring documents, pending and dead letters | `Ui_Dashboard_ShowsExpiringPendingAndDeadLetters` |

### F-16 Quality and tenancy

| ID | Requirement | Acceptance |
|---|---|---|
| PR-Q-05 | Row-level security in SQL Server | `Tenancy_WhenSessionContextMissing_ReturnsNoRows` |
| PR-Q-06 | Console coverage at least 65 percent | coverage report |
| PR-Q-07 | Required named tests exist for assignment refusal, fire date and catch-up | test names in the suite |

## Revision history

- **2026-12-14.** Version 1.2 adds F-14 to F-16 from the build-gap audit.
