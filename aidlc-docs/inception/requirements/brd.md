# Business Requirements Document

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Document:** Business Requirements Document
**Version:** 1.1
**Date:** 2026-12-13
**Status:** Approved for design
**Owner:** Fuad Hasan, learner
**Business owner:** Operations Director, Acme Logistics
**Source brief:** `docs/hr-question-paper-project-3.md`
**Baseline:** `docs/project-3-scope-decisions.md` and `aidlc-docs/inception/requirements/srs.md`

## 1. Business context

Acme Logistics runs 80 trucks and 110 drivers from one depot, serving three
client companies. Dispatch is still partly paper-driven. Last month a truck left
the depot with an expired driver licence and expired insurance. The police
stopped it. The client threatened to leave. The incident turned a paperwork gap
into a public safety and commercial event, and it is the reason this project
exists.

Three further failures sit behind the incident:

- Warning letters are handwritten, late, sometimes sent twice and written only
  in English, although about half the drivers read Bangla.
- Drivers use a phone app on a weak network. A retried start sometimes records
  two trips, so the operating record and the client invoice disagree.
- HR cannot change a letter rule without a software release, so the rule is
  often out of date by the time it matters.

The operations director asks for four outcomes: no unsafe trip, reliable trips
on a bad network, letter rules HR can change without a release, and no data
crossing between client companies.

## 2. Business objectives

| ID | Objective | Measure of success | Baseline | Owner | Source |
|---|---|---|---|---|---|
| BO-01 | No unsafe trip leaves the depot | Zero assignments or trip starts for a vehicle or driver whose licence, registration or insurance is expired, invalid or missing at the action instant, across a 90-day audit | One known incident last month | Operations director | Brief item 01 |
| BO-02 | A retry never creates a second trip | Ten retries of one start produce one trip transition and ten identical responses; zero duplicate trips in the reconciliation report | Duplicate trips reported when signal drops | Operations director | Brief item 02 |
| BO-03 | No client-company data crosses to another | Zero successful cross-company reads or writes in the security suite and in the quarterly access review | No automated proof today | Client companies | Brief item 03 |
| BO-04 | HR changes a rule without a release | HR drafts, validates, publishes and dry-runs a rule in one working day without a software release | Every change needs a release | HR officer | Brief item 04 |
| BO-05 | One letter per episode, in the driver's language | Zero second letters for the same cool-down key inside the cool-down; 100 percent of issued letters in the driver's preferred language | Handwritten, late, doubled, English only | HR officer | Brief item 04 |
| BO-06 | No outgoing letter is silently lost | 100 percent of letters stored before the first send attempt; every failure retried or visibly dead-lettered within one working day | No delivery evidence | HR officer | Brief item 04 |
| BO-07 | Every change is attributable | 100 percent of eligibility, rule, letter, user and tenant changes carry an audit row with actor, UTC instant and before and after values | Paper and memory | Company administrator | High-level platform requirement |
| BO-08 | Every published rule is bilingual | 100 percent of published rules hold approved English and Bangla templates; zero single-language rules | No proof today; letter rules are not data | HR officer | SRS D-02 |

## 3. Stakeholders

| Stakeholder | Interest | Influence |
|---|---|---|
| Operations director | No unsafe trip; client retention | Sponsor, final acceptance |
| Fleet managers | Fast dispatch with a clear refusal; expiring documents visible | Daily users |
| HR officers | Correct bilingual letters; rules and dry run they control | Daily users |
| Drivers | One screen, Bangla, works on a weak signal | End users |
| Client companies | Their data stays theirs; service is reliable | Commercial relationship |
| Company administrators | User access and roles, no shared logins | Control access |
| Platform administrator | Company onboarding, health, support, security review | Operates the platform |
| Assessor | Every graded behaviour demonstrable through Swagger and tests | Acceptance |

## 4. Scope

### 4.1 In scope

- Fleet master data, driver records in Bangla and English, and licence,
  registration and insurance documents.
- The Dhaka-time eligibility gate at assignment and trip start, including
  rejection of an invalid document date at write.
- Trips and assignments.
- The versioned mobile API with idempotency.
- Client-company isolation and the own-record scope for drivers.
- Audit for eligibility, rule, letter, user and tenant changes.
- Letter templates, rules as data, conflict detection, cool-down, bilingual
  letters, outbox retry and dead-letter.
- Dry run.
- Sign-in with lockout and silent refresh, and user administration through list,
  create, edit role, deactivate and reactivate, with no self-deactivation and at
  least one active company administrator.
- Paginated search, problem-details errors and a ten-screen console.

### 4.2 Out of scope

A mobile app, GPS, fuel, maintenance, bulk downloads, payroll, attendance,
leave, recruitment, separation and final settlement, PDF letters, MFA at launch,
SMS, in-app notifications, client billing and statutory reports beyond simple
counts.

Password reset and administrator-set passwords are also out of scope. So are
English-only and Bangla-only rule variants: every rule in v1 is bilingual.

### 4.3 Why these are out

None is graded. Each would consume delivery time needed for the six graded
behaviours and the assessment evidence. Password reset adds email and outbox
scope for a function nobody grades. A single-language rule would send an English
letter to a Bangla reader, which is the defect this project exists to remove.
The excluded items can be added later behind the same tenant, audit and outbox
foundations.

## 5. Business requirements

| ID | Business requirement | Owner | Source | Verification |
|---|---|---|---|---|
| BR-01 | Dispatch must refuse an assignment or trip start when the driver licence, vehicle registration or vehicle insurance is expired or invalid at the action instant in Asia/Dhaka. | Operations director | Brief item 01; SRS D-01 | `Assignment_WhenRefused_WritesNoAssignment`; `TripStart_WhenDocumentExpiredAfterAssignment_IsRefused` |
| BR-02 | The refusal must name the failing document or field, its expiry date where one exists, and the instant checked, in language a dispatcher can act on. | Fleet manager | Brief item 01; SRS D-01 | `Eligibility_WhenLicenceExpired_ReturnsDocumentExpired` |
| BR-03 | A document that expires today must remain valid until the end of the Dhaka day. A future expiry is valid. A missing or unparseable expiry, an expiry not after the issue date, or a future issue date is invalid and blocks. | Operations director | Brief item 01; SRS D-01 | `Eligibility_WhenDocumentExpiresTodayDhaka_IsValid`; `Eligibility_WhenExpiryMissing_IsBlockedAsInvalid`; `Eligibility_WhenExpiryFuture_IsValid` |
| BR-04 | The mobile driver surface must be versioned and every write must be idempotent, so a retry never creates a second trip. | Operations director | Brief item 02 | `TripStart_WhenSameKeyRepeated_ReturnsOriginalResponse` |
| BR-05 | Every record must belong to exactly one client company, and no company may read or write another's data. A foreign identifier must return 404. | Client companies | Brief item 03 | `VehicleRead_WhenOtherTenant_ReturnsNotFound` |
| BR-06 | HR must be able to define, validate, publish, version and disable letter rules as data, without a software release. Every published rule requires approved English and Bangla templates (BRR-17). | HR officer | Brief item 04; SRS D-02 | `Rule_WhenDraftValid_IsSaved`; `Rule_WhenPublished_IsImmutableAndNewVersionIncrements` |
| BR-07 | A rule must send at most one letter per exact-rule unique key of company, driver, rule lineage and subject reference, and the cool-down must suppress a second letter for the same driver, letter event and subject reference across rule versions. A retry or repeated evaluation must not send again. | HR officer | Brief item 04; SRS D-02 and D-03 | `RuleEvaluation_WhenLetterInsideCoolDown_IsSuppressed`; `RuleEvaluation_WhenEvaluatedTenTimesOnFireDate_CreatesOneLetter` |
| BR-08 | A letter must be written in the driver's preferred language and stored before any send attempt. Every published rule behind that letter holds approved English and Bangla templates (BRR-17). | HR officer | Brief item 04; SRS D-02 | `Letter_WhenIssued_StoresRenderedBodyBeforeSend`; `TemplateRender_WhenEnglishAndBangla_RendersBoth` |
| BR-09 | A failed email must be retried with backoff and must end in a visible dead-letter state that HR can inspect and resend. | HR officer | Brief item 04 | `Outbox_WhenDeliveryFails_RetriesThenDeadLetters` |
| BR-10 | A dry run must show what would be sent, to whom, in which language and why, and must send and write nothing. | HR officer | Brief item 05 | `DryRun_WhenRun_WritesNoLetterOutboxOrAttempt` |
| BR-11 | Templates must be plain text, use a whitelisted placeholder set and never execute as code. | HR officer | Brief item 06; SRS D-15 | `TemplateRender_WhenScriptContent_IsEncodedNotExecuted`; `TemplateRender_WhenPlaceholderUnknown_FailsWithoutLetter`; security review in the security suite |
| BR-12 | Every material change must be auditable with actor, before and after values and a UTC instant, in the same transaction as the change. | Company administrator | High-level platform requirement | `Audit_WhenChangeCommitted_WritesAppendOnlyEntry` |
| BR-13 | Users must sign in with hashed passwords and server-side roles; a caller without the role receives 403 and a caller without a token receives 401. | Company administrator | Assessment hard constraint | `Auth_WhenTokenMissing_Returns401`; `Auth_WhenRoleNotPermitted_Returns403` |
| BR-14 | A driver must see only their own records; a record outside their scope must return 404. | Driver, client company | Assessment hard constraint | `Driver_WhenReadsAnotherDriversTrip_ReturnsNotFound` |
| BR-15 | Dates, deadlines and letter fire dates must use Dhaka time and the Friday and Saturday weekend. | HR officer, operations | Assessment hard constraint | `Eligibility_WhenServerInUtc_EvaluatesInDhaka`; `RuleEvaluation_WhenFireDateFallsOnWeekend_SendsNextWorkingDay` |
| BR-16 | Driver names, letters and search must work in Bangla and English without transliteration. | Driver, HR officer | Assessment hard constraint | `Driver_WhenBanglaNameSaved_RoundTripsUtf8`; `Search_WhenBanglaOrEnglish_ReturnsMatches` |

## 6. Business rules

| ID | Rule | Consequence |
|---|---|---|
| BRR-01 | An expired document is expired from 00:00 Dhaka on the day after its expiry date. | A document expiring today is valid all day today. |
| BRR-02 | A missing or unparseable expiry, an expiry not after the issue date, or a future issue date is invalid and blocks. A future expiry is valid. | The system never guesses a legal date. |
| BRR-03 | Eligibility is checked at assignment against the planned start and at trip start against the actual start. | A document that expires between the two checks blocks the start. |
| BRR-04 | There is no override of an expiry block in v1. | A dispatcher cannot waive safety. |
| BRR-05 | The client company comes from the token. A company value in a body or query is ignored. | A caller cannot choose a tenant. |
| BRR-06 | A record outside the caller's company or own-record scope returns 404, not 403. | The API does not confirm that another company's record exists. |
| BRR-07 | Friday and Saturday are the weekend; Sunday to Thursday are working days. | A letter fire date on the weekend dispatches on Sunday. |
| BRR-08 | The cool-down is 30 days by default, configurable from 1 to 365. | A duplicate episode is suppressed, not silently re-sent. |
| BRR-09 | "The same letter" means the same driver, the same letter event and the same subject reference, across rule versions. The subject reference is DocumentType:DocumentNumber:IssueDate for an expiry letter, never a database row id; a warning uses the warning episode id. The exact-rule unique key of company, driver, rule lineage and subject reference is the primary duplicate guard; the cool-down is the secondary guard. | A renewed document creates a new reference and may produce a new letter immediately; a corrected re-record of the same document does not. |
| BRR-10 | A published rule is immutable. A change creates a new version. | An auditor can reconstruct what was sent. |
| BRR-11 | The conflict key is company, event, document type, template code and language. A rule reserves the key for both English and Bangla, and a warning rule uses document type None so no key is null. | Two rules cannot send the same letter for the same event in either language. |
| BRR-12 | A template is text; rendering substitutes values only. | A template cannot execute code or reach the file system. |
| BRR-13 | A letter is stored before send and is immutable after issue. | A later template change cannot rewrite history. |
| BRR-14 | A failed send retries at 1, 5, 15 and 60 minutes and then 6 hours, maximum 5 attempts by default. | A transient outage clears; a permanent failure surfaces quickly. |
| BRR-15 | Audit is append-only and written in the same transaction as the change. | A change without a trail cannot commit. |
| BRR-16 | Money, if introduced later, uses decimal(18,2); this release stores no money. | No floating-point currency. |
| BRR-17 | Every published rule requires approved English and Bangla templates of one template family. English-only and Bangla-only rules are out of scope in v1, and warning rules use document type None. | A rule cannot publish with one language, so no driver receives a letter in a language they do not read. |

## 7. Business process changes

### 7.1 Dispatch

Before: a dispatcher checks a paper file, sometimes misses an expiry, and the
truck leaves. After: the dispatch form calls the API. A valid assignment returns
201 and stores an eligibility snapshot. An invalid one returns 409 with the
document or field, the expiry where one exists and the checked instant. The
dispatcher cannot override it.

### 7.2 HR letters

Before: HR writes a letter by hand, translates it late and may send it twice.
After: HR drafts a rule, validates it, publishes it, dry-runs it and reads the
candidates. Both language templates must be approved before publish. The
scheduler evaluates one subject at a time in Dhaka, renders the driver's
language, stores the letter and queues delivery. A failure is retried and then
dead-lettered visibly.

### 7.3 Driver trip

Before: the app retries on a weak signal and sometimes creates two trips. After:
the app sends an `Idempotency-Key`. The first request changes the trip; every
retry replays the stored response. A different body with the same key is
refused.

## 8. Success measures and reporting

| Measure | Target | Source |
|---|---|---|
| Unsafe assignments | 0 in the audit period | Assignment refusals and audit |
| Duplicate trips | 0 for a ten-retry test and 0 in reconciliation | Mobile API ledger |
| Cross-company access | 0 successful foreign reads or writes | Security suite and audit |
| Letters inside cool-down | 0 duplicates for the same cool-down key | Letter unique key and suppression report |
| Letters in wrong language | 0 | Letter language, template approval and rule publish check |
| Published rules missing a language | 0 | Rule publish validation and audit |
| Dead letters older than one working day | 0 without an owner | Dashboard |
| Rule change lead time | Under 1 working day, no release | Rule audit timestamps |
| Audit coverage | 100 percent of material changes | Audit reconciliation |

## 9. Risks and mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| UTC and Dhaka boundary implemented incorrectly | Medium | High | Named boundary tests on both sides of midnight and a server-clock test |
| Tenant leak through a raw query | Medium | Critical | Global query filter, row-level security, per-route 404 tests, review of raw SQL |
| Idempotency implemented as a unique index only | Medium | High | Store key, hash and response; replay the stored response; test ten retries |
| Duplicate letter from two rules or a republish | Medium | High | Per-language conflict key, immutable versions, unique letter key, cool-down |
| A rule publishes with only one language | Low | High | Bilingual publish check, BRR-17 and a conflict key reserved in both languages |
| Template injection | Low | Critical | Plain text, whitelist placeholders, no evaluator, HTML encoding, abuse tests |
| Outbox lost on restart | Low | High | Outbox in the same transaction, row locks, retry and dead-letter |
| Weekend rule ignored in scheduling | Medium | Medium | Dhaka working-day helper and a named weekend test |
| Bangla corrupted by encoding | Low | High | `nvarchar`, UTF-8 end to end, round-trip tests |
| Docker or Make unavailable on the assessor machine | Medium | High | One-command start documented and verified; commands remain the source of truth |
| Scope creep into a dispatch board | Medium | Medium | Ten screens fixed; no board in this release |

## 10. Assumptions and dependencies

- The three client companies and the fleet size in the brief are the seed
  baseline.
- The driver phone client is supplied elsewhere; this project exposes the API.
- SMTP is available in deployment; tests use a capture server or fake sender.
- The operations director accepts the no-override rule for v1.
- The operations director accepts that every rule is bilingual in v1.
- The assessment environment can run Docker, .NET 10, Node 20 or newer, Python
  3.10 or newer and GNU Make.

## 11. Traceability to the brief

| Brief item | Business requirements | Business rules | Epics | Stories |
|---|---|---|---|---|
| 01 Expired documents block | BR-01, BR-02, BR-03 | BRR-01 to BRR-04 | EP-04, EP-05 | US-09, US-10, US-11 |
| 02 Versioned mobile API, retry safe | BR-04 | BRR-05, BRR-13, BRR-14 | EP-06 | US-12, US-13, US-14, US-15 |
| 03 No data crossing companies | BR-05, BR-14 | BRR-05, BRR-06 | EP-02 | US-03, US-04, US-05 |
| 04 Rules as data, one letter, language, retry | BR-06, BR-07, BR-08, BR-09 | BRR-08 to BRR-14, BRR-17 | EP-07 | US-16 to US-21 |
| 05 Dry run sends nothing | BR-10 | BRR-13 | EP-08 | US-22 |
| 06 Templates are text, never code | BR-11 | BRR-12 | EP-07 | US-18 |

## 12. Revision note

**2026-12-13.** Version 1.1 applies the SRS decision correction and closes three
gaps found in review.

- **D-01.** BR-03 and BRR-02 now state that a future expiry is valid and name the
  three invalid cases: a missing or unparseable expiry, an expiry not after the
  issue date, and a future issue date. BR-01 and BR-02 cover invalid as well as
  expired documents, and BO-01 measures them.
- **D-02.** BRR-17 makes approved English and Bangla templates a publish
  condition, BRR-11 reserves the conflict key in both languages, BR-06 and BR-08
  reference BRR-17, and BO-08 measures the result.
- **D-03.** BRR-09 defines the subject reference as
  DocumentType:DocumentNumber:IssueDate and names the exact-rule unique key as
  the primary duplicate guard and the cool-down as the secondary guard. BR-07
  uses the exact-rule key.

The revision also adds sign-in and user administration with the two guards to
scope, moves password reset and single-language rules out of scope, gives every
business objective an owner and a source, and records the security review under
BR-11. No BR or BRR identifier was renumbered or retired.

## 13. Approval

| Gate | Approver | Date |
|---|---|---|
| Business requirements | Fuad Hasan, under the initial standing instruction to run inception | 2026-12-11 |
| Decision correction | Fuad Hasan, requested on his behalf | 2026-12-13 |

BMAD agent: Mary


## Version 1.2 - Gap remediation business requirements

| ID | Business requirement | Owner | Source | Acceptance test |
|---|---|---|---|---|
| BR-16 | Letters must be produced by an automatic daily evaluation with catch-up, not only by a manual button, so a missed day does not lose a warning. | Operations director, HR | Brief item 04; SRS D-04 | `RuleEvaluation_WhenWorkerMissesDays_CatchesUpOnce` |
| BR-17 | A warning letter must be possible for a driver outside a document expiry, and a warning must not double-send. | HR | Brief warning letters; SRS D-02 | `Warning_WhenRunTwice_DoesNotDuplicate` |
| BR-18 | A rule change must preserve the history of what was sent; the earlier version stays readable. | HR, audit | SRS D-02 | `Rule_WhenNewVersionPublished_OldVersionRemainsReadable` |
| BR-19 | HR must be able to edit, run, print and disable rules and letters from the console, and see expiring and failed output on the dashboard, without Swagger or a release. | HR, operations | SRS D-12 | `Ui_Rules_EditsDraftAndRevalidates`, `Ui_Dashboard_ShowsExpiringPendingAndDeadLetters` |
| BR-20 | The tenant boundary must hold at the database, not only in application code. | Operations director | SRS FR-TEN-02 | `Tenancy_WhenSessionContextMissing_ReturnsNoRows` |

## Revision history

- **2026-12-14.** Version 1.2 adds BR-16 to BR-20 from the build-gap audit.
