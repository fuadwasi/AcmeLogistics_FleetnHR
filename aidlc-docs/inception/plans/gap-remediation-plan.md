# Gap Analysis and Remediation Plan

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Date:** 2026-12-14
**Trigger:** `project-3-missing-features.md` audit and the instruction to explain
why those features were missing, add them to the requirement documents, implement
them, test, deploy and verify on the UI.

## 1. Why the features were missing

The BMAD document generation was **not** the root cause. The BRD, PRD, SRS,
stories and QA checkpoints already require almost every feature the audit lists:

| Requirement | Where it was already written |
|---|---|
| Daily Dhaka evaluation with catch-up | SRS D-04, SRS component table ("Background rule evaluator: daily, idempotent, catch-up safe") |
| Warning letters for a warning episode | SRS D-02 and subject-reference definition, story US-16 acceptance 6 |
| Rule versioning, published version immutable | SRS D-02, story US-17 acceptance 3, QA checkpoint for `Rule_WhenPublished_IsImmutableAndNewVersionIncrements` |
| Print-friendly HTML | SRS D-12 and D-11 |
| Recipients part of the rule | SRS FR-RUL-01, story US-16 |
| Disable with a reason and audit | SRS D-02, story US-17 acceptance 4 |
| Dashboard lists | SRS D-12, QA checkpoint `Ui_Dashboard_ShowsExpiringPendingAndDeadLetters` |
| Row-level security | SRS FR-TEN-02, technical-context table |
| Named assignment and catch-up tests | Action plan mandatory test list, SRS test matrix |
| Console 65 percent coverage | Action plan 10.5 |

The failure was in the construction slicing and the gate, not in the business
analysis:

1. **No traceability check.** The units and stories grouped HR behaviour into
   "rules, letters and outbox" and named tests in their acceptance criteria, but
   nothing compared the SRS requirement list with the unit list, the story list
   and the test list. Story US-17 named
   `Rule_WhenPublished_IsImmutableAndNewVersionIncrements`; that test was never
   written and no gate noticed.
2. **The implementation followed the demo path, not the decisions.** Manual run,
   dry run and resend were built because they are easy to demonstrate. Daily
   evaluation, warning episodes, version increments, recipients and letter
   status sync are background behaviours that were never scheduled into a unit.
3. **The build gate checked the tests that existed.** Passing suites were treated
   as completion, so a missing test read as a passing requirement.
4. **Docs drifted after the fact.** The audit itself was taken at an older commit
   and lists items fixed later (trip creation/details, OpenAPI counts, metrics,
   tree cleanliness, tag position). Those are stale findings, not current gaps.
5. **Some requirements lived only in decisions.** D-04, D-09, D-12 and FR-TEN-02
   never became story acceptance criteria or QA checkpoints with an owner, so they
   were easy to skip.

Conclusion: the analysis was adequate; the missing piece was a requirement-to-test
traceability gate and a construction plan that carried every decision into a unit.

## 2. What is still missing (verified at the current commit)

The audit was re-checked against HEAD. Already fixed since the audit: trip
creation/details/routes, Trips screen for staff, document viewer, company
creation, employee IDs, OpenAPI 41/55, Playwright 18 green, metrics and tag.

Still open:

| ID | Gap | Severity |
|---|---|---|
| HR-01 | No automatic daily evaluation or catch-up marker | High |
| HR-02 | Warning rules return zero candidates; no warning episode | High |
| HR-03 | Publish does not create version n+1 or keep a readable history | High |
| HR-04 | Console cannot edit a draft rule | High |
| HR-05 | Console cannot run a rule | Medium |
| HR-06 | No print-friendly letter view | Medium |
| HR-07 | Letter status never follows delivery | Medium |
| HR-08 | Rule recipients are ignored; only the driver is queued | Medium |
| HR-09 | Disable takes no reason and stores none | Medium |
| HR-10 | Dashboard has totals but no expiring/pending/dead-letter lists | Medium |
| HR-11 | No console template management | Low |
| HR-12 | No local SMTP sink for the Docker demo | Medium |
| HR-13 | Outbox attempts are hard-coded | Low |
| HR-14 | A live run accepts a future range | Medium |
| Q-01 | No named assignment-refusal API test | High |
| Q-02 | No named fire-date/catch-up tests | High |
| Q-03 | Playwright lacks assignment-refusal and dry-run flows | High |
| Q-04 | Console coverage below the 65 percent floor | High |
| Q-05 | No SQL Server row-level security | Medium |
| Q-06 | Audit row and business change are separate saves | Medium |
| Q-07 | Idempotency refusal replay returns a different body | Medium |
| Q-08 | Template render failure is not a controlled refusal | Medium |
| Q-10 | Angle brackets in `aidlc-docs/` | Medium |
| Q-13 | Seed passwords are committed | Medium |

## 3. Plan

### 3.1 Documents first

1. Add a **requirements traceability matrix** (`aidlc-docs/inception/plans/requirements-traceability.md`)
   mapping every FR and decision to a story, a QA checkpoint and a test.
2. Update **BRD, PRD, SRS, epics, user stories, QA checkpoints and acceptance
   criteria** with a Version 1.2 gap-remediation section: new requirements
   FR-HR-15 to FR-HR-23, FR-Q-01 to FR-Q-10, stories US-35 to US-48 and QA
   checkpoints QA-128 onward. Each story carries acceptance criteria and named
   tests.
3. Add a **gate rule** to the state: a story is not done until its named tests
   exist and pass, and a requirement is not done until it appears in the matrix.

### 3.2 Build waves

| Wave | Scope | Exit criteria |
|---|---|---|
| W1 | Warning episodes, rule versioning, daily evaluator with catch-up | API tests for warning, version history, catch-up; evaluator wired |
| W2 | Letter issuance service, recipients, status sync, disable reason, future-run guard, template refusal | API tests for each rule; dispatcher updates letter status |
| W3 | Console rule editor, run action, version history, disable reason, templates page, warnings, print view, dashboard lists | Playwright flows for each |
| W4 | Quality: named tests, assignment-refusal and dry-run UI tests, audit transaction, idempotency replay body, angle brackets, configurable attempts, seed password handling | Suites and lint clean |
| W5 | Coverage to 65 percent, row-level security migration and connection interceptor, mail sink | Coverage report and RLS test |
| W6 | Deploy, UI verification, repeat until no failures | Live check suite green |

### 3.3 Verification loop

For each wave: build, unit/API tests, Angular tests, Playwright, lint. After W6:
publish, migrate, restart, run the live suites, and repeat the audit against the
new build. A wave is only complete when the live check passes.

## 4. Acceptance for this remediation

- Every remaining row in section 2 is either implemented with a test or removed
  with a written reason.
- BRD/PRD/SRS/epics/stories/QA name the new requirements and acceptance criteria.
- `make test` and `make lint` pass; console coverage reports at least 65 percent.
- The hosted UI demonstrates: daily and manual rule runs, a warning letter,
  rule version history, print view, letter status, recipients, disable reason,
  dashboard lists and template approval.
- The live verification suite passes with no failures.
