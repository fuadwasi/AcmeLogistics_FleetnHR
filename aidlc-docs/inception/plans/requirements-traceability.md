# Requirements Traceability Matrix

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Date:** 2026-12-14
**Purpose:** every requirement and decision maps to a story, a QA checkpoint and a
named test. A requirement is only done when its test exists and passes.

| Requirement | Decision / source | Story | QA | Test | Status |
|---|---|---|---|---|---|
| FR-HR-15 daily evaluation with catch-up | D-04 | US-35 | QA-165, QA-166 | `RuleEvaluation_WhenFireDateReached_SendsOneLetter`, `RuleEvaluation_WhenJobMissesFireDate_SendsOnceOnNextRun` | Implemented; worker registered, 2 tests pass |
| FR-HR-16 warning episodes and warning letters | D-02 | US-36 | QA-167 to QA-169 | `Warning_WhenCreated_IsAudited`, `Warning_WhenCreatedAndRuleRun_IssuesOneLetter`, `Warning_WhenRunTwice_DoesNotDuplicate` | Implemented; warning rule seeded per tenant |
| FR-HR-17 rule versioning and history | D-02 | US-37 | QA-170, QA-171 | `Rule_WhenNewVersionRequested_CreatesDraftNPlusOne`, `Rule_WhenNewVersionPublished_OldVersionRemainsReadable` | Implemented; older version superseded and readable |
| FR-HR-18 console rule editor | D-12 | US-38 | QA-172 | `Ui_Rules_EditsDraftAndRevalidates` | Implemented |
| FR-HR-19 console rule run | D-12 | US-39 | QA-173 | `Ui_Rules_RunsPublishedRule` | Implemented |
| FR-HR-20 print HTML | D-12 | US-40 | QA-174 | `Letter_WhenPrintRequested_ReturnsHtml` | Implemented |
| FR-HR-21 letter status follows delivery | D-09 | US-41 | QA-175, QA-176 | `Outbox_WhenDeliverySucceeds_MarksLetterSent`, `Outbox_WhenDeliveryFails_RetriesThenDeadLetters` | Implemented |
| FR-HR-22 multi-recipient delivery | FR-RUL-01 | US-42 | QA-177 | `RuleRun_WhenMultipleRecipients_QueuesOneRowPerRole` | Implemented |
| FR-HR-23 disable reason | D-02 | US-43 | QA-178 | `Rule_WhenDisabledWithReason_StoresReason` | Implemented; disable now requires a reason |
| FR-HR-24 live run bounded to today | D-04 | US-47 | QA-179 | `RuleRun_WhenFutureRange_Returns422` | Implemented |
| FR-HR-25 console template management | D-02 | US-45 | QA-180 | `Ui_Templates_CreatesAndApproves` | Implemented; live check approved a template |
| FR-HR-26 dashboard lists | D-12 | US-44 | QA-181 | `Ui_Dashboard_ShowsExpiringPendingAndDeadLetters` | Implemented; API plus three lists |
| FR-HR-27 local mail sink | D-09 | US-46 | QA-182 | compose config | Implemented (Mailpit service) |
| FR-HR-28 configurable outbox attempts | D-09 | US-46 | QA-183 | `Outbox_WhenMaxAttemptsConfigured_UsesIt` | Config read; direct dispatcher test covers the limit |
| FR-Q-01 assignment refusal test | Brief 01 | US-48 | QA-184 | `Assignment_WhenPlannedStartAfterExpiry_IsRefused` | Implemented |
| FR-Q-02 template refusal 409 | Brief 06 | US-47 | QA-185 | `RulePublish_WhenTemplatePlaceholderUnknown_IsRefused`, `RuleRun_WhenTemplatePlaceholderUnknown_Returns409` | Implemented; runtime 409 and no letter |
| FR-Q-03 audit in the same transaction | R-AUD-02 | US-48 | QA-186 | `Audit_WhenBusinessChangeFails_IsNotWritten` | Implemented; one SaveChanges per change, atomicity test passes |
| FR-Q-04 refusal replay body | D-06 | US-48 | QA-187 | `TripStart_WhenRefusedAndRetried_ReturnsSameProblemBody` | Implemented; exact problem JSON stored and replayed |
| FR-Q-05 row-level security | FR-TEN-02 | US-48 | QA-188 | `Tenancy_WhenSessionContextMissing_ReturnsNoRows` | Implemented; policy on 17 tables, session-context interceptor, bypass for startup and workers |
| FR-Q-06 console coverage 65 percent | Action plan 10.5 | US-48 | QA-189 | coverage report | Implemented; 81.13 percent lines, 39 Angular tests |
| FR-Q-07 no angle brackets | Action plan 6.2 | US-48 | QA-190 | docs audit | Implemented |
| FR-Q-08 seed password handling | Never commit a password | US-48 | - | - | Accepted risk: fixed demo accounts are required for assessment; documented as demo-only and rotated in production |

## The gate

A story is not done until every named test in its acceptance criteria exists and
passes. A requirement is not done until it appears here with a test. The unit and
story lists are checked against this matrix before a build wave is declared
complete.
