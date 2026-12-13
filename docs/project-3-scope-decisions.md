# Project 3 - Locked Scope Decisions

**Status:** Approved
**Date:** 2026-12-11
**Repository:** `Acme_Logistics`
**Companion to:** `docs/project-3-requirements.md` (unchanged by this file)
**Decision owner:** Learner, on the recommendations in this file

This file records the two product decisions left open in `project-3-requirements.md`, plus one clarification the discussion exposed: the exact meaning of a rule's trigger. It does not restate the requirement set and does not modify it. Where this file and the requirement file differ, this file wins for the points it covers.

## 1. Decision record

| ID | Decision | Ruling | Replaces |
|---|---|---|---|
| `D-12` | Angular console depth | Option A: sign-in, user CRUD, fleet list/detail/edit, dispatch form with refusal, rule editor and publish, dry run, letter list and resend. No dispatch board. | Open item 1 of the requirement file |
| `D-13` | Rule trigger semantics | Exact fire date per subject, not a rolling window. A rule fires once when its computed fire date has arrived and no letter exists for that rule and subject reference. | Ambiguity in `D-02` of the requirement file |
| `D-14` | Cool-down | 30 days by default, configurable per rule from 1 to 365. Same letter means same driver, same letter event and same subject reference, across rule versions. | Confirms `D-03` of the requirement file |

## 2. D-12 Console scope

### 2.1 Included

| Screen | Roles | Operations |
|---|---|---|
| Sign in | All | Email and password, lockout message, redirect to role home |
| Users | Company administrator | List, create, edit role, deactivate, reactivate |
| Vehicles | Fleet manager | List, detail, create, edit, document status |
| Drivers | Fleet manager, HR | List, detail, create, edit, licence status, preferred language |
| Documents | Fleet manager | Record a licence, registration or insurance; see active and superseded |
| Dispatch | Fleet manager | Choose trip, driver and truck; create assignment; read the refusal inline |
| Rules | HR officer | List, editor, validate, publish, disable, version history |
| Dry run | HR officer | Choose rule and date range; read would-send, suppressed and skipped |
| Letters | HR officer | List, detail, rendered body, delivery attempts, resend |
| Dashboard | Fleet manager, HR | Expiring documents, pending letters, dead letters |

### 2.2 Excluded

- Day board or calendar of all trucks and drivers.
- Drag-and-drop assignment.
- Availability timeline and conflict visualisation.
- Bulk assignment, export and print of operational lists.
- Charts beyond simple counts.

### 2.3 Reason

The graded behaviours are API behaviours. Every excluded item is presentation over data the API already exposes, so a grader can still demonstrate any of them through Swagger. The included set is enough to operate the system and to show the refusal, the rule lifecycle and the dry run without a terminal. Excluding the board protects delivery time for phases 3 to 7, which carry the six graded requirements.

### 2.4 Consequence

The Angular application has ten routed screens, one guard, one role-based menu and one HTTP interceptor for token refresh. It holds no business rule: eligibility, validation and conflict decisions are displayed, never recomputed.

## 3. D-13 Rule trigger semantics

### 3.1 Ruling

A rule evaluates one subject reference, for example one insurance policy. For `direction = before` and `offsetDays = 14`, the fire date is `expiryDate - 14 days` in Asia/Dhaka. For `direction = after`, it is `expiryDate + offsetDays`.

The rule fires when both conditions hold:

1. The fire date has arrived: `evaluationDate >= fireDate` in Dhaka.
2. No letter exists for this driver, this rule and this subject reference.

It then stops firing for that subject reference. There is no rolling window and no daily repeat.

### 3.2 Why

- The letter date is predictable: HR can say "the letter goes out on 17 January", and the dry run shows one row per driver rather than fourteen.
- A missed job does not lose the letter. Because the condition is "fire date has arrived", a run on the 18th, after downtime on the 17th, still sends once rather than skipping the episode.
- Duplicate protection is layered: the uniqueness of the letter per rule and subject reference is the primary guard, and the cool-down is the second guard against a republished rule or a new rule lineage.

### 3.3 Consequences

| Area | Effect |
|---|---|
| Rule validation | `offsetDays` must be 0 to 180; a rule with an offset that can never be reached is still valid, because the subject may change |
| Evaluation query | Select subjects whose fire date is on or before today and which have no letter for this rule and reference; run in Dhaka date terms |
| Catch-up | A missed day is caught up on the next run, once, with no burst, because the letter uniqueness check runs first |
| Dry run | Evaluates the same predicate over a requested date range and reports the fire date per candidate |
| Reminder cadence | Not supported in v1. Two reminders need two rules, which must differ in template or language under the conflict key; the same template at two offsets is a conflict by design |
| Tests | The exact-day and catch-up cases below become mandatory |

### 3.4 Correcting an earlier statement

In the discussion, a cadence of "warn at 14 days, again at 7" was described as possible with two rules and a 7-day cool-down. That is not true under the conflict key as specified, because both rules would share tenant, event, document type, template and language. A cadence would require either a different template per reminder or a change to the conflict key. Neither is adopted. The corrected position is: **v1 has one letter per rule per subject reference, fired at an exact offset.**

## 4. D-14 Cool-down

### 4.1 Ruling

The default cool-down is 30 days, configurable per rule from 1 to 365. "The same letter" means the same driver, the same letter event and the same subject reference, regardless of rule lineage, template wording or rule version.

### 4.2 What the number does and does not do

| It does | It does not |
|---|---|
| Block a second letter for the same driver, event and subject reference inside the window | Delay the first letter |
| Suppress a republished rule version that would re-send the same episode | Block a letter for a different driver |
| Record a suppression with the date it lifts, visible in the dry run | Block a letter for a renewed document |

### 4.3 Worked example

```text
Policy P-100 expires 31 Jan.
Rule: insurance expiry, 14 days before, cool-down 30 days.
Fire date: 17 Jan.

17 Jan  evaluation -> letter created for P-100, status queued, then sent.
18 Jan  evaluation -> no letter exists condition fails; nothing happens.
20 Jan  driver renews: P-101 recorded, P-100 superseded.
        Subject reference for the new episode is P-101.
15 Apr  P-101 is 14 days from expiry -> new letter allowed,
        although 30 days have not passed since 17 Jan,
        because the subject reference changed.
```

### 4.4 Why 30 days

The cool-down is a ceiling, not a schedule, so its only job is to decide how long "already told them" lasts. Thirty days covers a monthly review cycle and absorbs a retried job, a re-evaluation and a republished rule. A shorter default, such as 7 days, would let a re-recorded document or a rule edit re-send inside the same episode, which is the defect the brief describes. A longer default, such as 90 days, risks suppressing a genuine second warning on a new episode.

## 5. Implementation impact

| Item | Impact |
|---|---|
| `LetterRule` | Stores `direction`, `offsetDays`, `coolDownDays`; no change to the field set |
| Fire date | Computed, not stored: derived from the subject's expiry and the rule offset in Dhaka |
| Letter uniqueness | Unique on tenant, driver, rule and subject reference; this is the exact-rule primary guard |
| Cool-down query | Existence check on tenant, driver, event and subject reference across rule versions within `coolDownDays`; suppression stored in a suppression row |
| Scheduler | Daily in Dhaka; idempotent; catches up a missed day once |
| API | No route changes |
| Console | No screen change beyond the ten listed in section 2.1 |
| Tests | Four new named cases, listed below |

## 6. Tests this decision adds

| Case | Test name |
|---|---|
| Fire date reached, no prior letter | `RuleEvaluation_WhenFireDateReached_SendsOneLetter` |
| Fire date reached, prior letter exists | `RuleEvaluation_WhenLetterExistsForSubject_DoesNotSendAgain` |
| Job missed the fire date | `RuleEvaluation_WhenJobMissesFireDate_SendsOnceOnNextRun` |
| Ten evaluations on the fire date | `RuleEvaluation_WhenEvaluatedTenTimesOnFireDate_CreatesOneLetter` |
| Renewed document, inside the cool-down | `RuleEvaluation_WhenSubjectReferenceChanges_SendsNewLetterInsideCoolDown` |
| Same rule, different driver | `RuleEvaluation_WhenDifferentDriver_SendsSeparateLetters` |

## 7. What this file does not change

- The six graded requirements and their acceptance criteria.
- The API surface, error contract and versioning.
- The tenancy, audit, outbox and authentication requirements.
- The data model entities and invariants.
- The decision to defer separation, settlement, payroll and PDF letters.

## 8. Confirmation

| Decision | Ruling | Confirmed by |
|---|---|---|
| `D-12` Console scope | Option A, ten screens, no board | Learner, 2026-12-11 |
| `D-13` Trigger semantics | Exact fire date, catch-up once, no window | Learner, 2026-12-11 |
| `D-14` Cool-down | 30 days default, 1 to 365 configurable | Learner, 2026-12-11 |

BMAD agent: Mary
