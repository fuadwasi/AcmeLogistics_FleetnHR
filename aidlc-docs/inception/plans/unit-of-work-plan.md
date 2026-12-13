# Unit of Work Plan

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Stage:** INCEPTION - Units Generation
**Version:** 1.1
**Date:** 2026-12-13
**Status:** Approved and complete; unit gate approved
**Owner:** Fuad Hasan, learner

The 2026-12-13 refresh keeps the six answers and the eight-unit decomposition.
The 34-story set adds US-27 to US-30 to U-01 and US-31 to US-34 to U-08. No unit
was added, removed or renumbered.

## 1. Decomposition questions and answers

### Question 1
How should the system be decomposed?

A) Eight vertical units grouped by capability, delivered in dependency order

B) A single unit for the whole system

C) One unit per database table

X) Other (please describe after [Answer]: tag below)

[Answer]: A

### Question 2
How should units be ordered?

A) Platform foundation first, then fleet, eligibility, mobile, rules, letters, dry run, console

B) Console first, then the API

C) Alphabetical order

X) Other (please describe after [Answer]: tag below)

[Answer]: A

### Question 3
How should the graded behaviours be protected in the unit plan?

A) Every graded item maps to at least one unit and one story

B) The units are technical layers only

C) The graded items are covered by the test unit alone

X) Other (please describe after [Answer]: tag below)

[Answer]: A

### Question 4
How should code be organised in a greenfield repository?

A) Clean layers under `api/`, tests under `tests/`, Angular under `web/`, Playwright under `e2e/`

B) All code in one project

C) One repository per unit

X) Other (please describe after [Answer]: tag below)

[Answer]: A

### Question 5
When is the solution skeleton created?

A) After the design gate and the unit gate are approved

B) Before the requirements stage

C) During the first story

X) Other (please describe after [Answer]: tag below)

[Answer]: A

### Question 6
What is the completion rule for a unit?

A) A migration, seed change, API tests and named unit tests, demonstrable in Swagger

B) Code compiles

C) A pull request is opened

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## 2. Generation checklist

- [x] Define eight units with scope, inputs, outputs and definition of done.
- [x] Map every story to exactly one unit.
- [x] Map every graded item to at least one unit.
- [x] Create the dependency matrix.
- [x] Create the delivery order.
- [x] Record the critical path.
- [x] Record integration points and unit risks.
- [x] Document the greenfield code organisation strategy.
- [x] Confirm the solution skeleton is deferred until after the gates.
- [x] Validate that no story is unassigned.
- [x] Refresh the unit artifacts to 34 stories, the corrected decisions and the tenant route.

## 3. Artifacts

| Artifact | Path |
|---|---|
| Unit of work | `aidlc-docs/inception/application-design/unit-of-work.md` |
| Unit dependencies | `aidlc-docs/inception/application-design/unit-of-work-dependency.md` |
| Story map | `aidlc-docs/inception/application-design/unit-of-work-story-map.md` |

## 4. Unit summary

| Unit | Name | Stories | Graded link |
|---|---|---|---|
| U-01 | Platform foundation | US-01 to US-05, US-27 to US-30 | Supports 01, 03 |
| U-02 | Fleet master data and documents | US-06 to US-08 | Supports 01 |
| U-03 | Eligibility, assignment and dispatch | US-09 to US-11 | 01 |
| U-04 | Mobile API and idempotency | US-12 to US-15 | 02 |
| U-05 | Templates and rules | US-16 to US-18 | 04, 06 |
| U-06 | Letters, cool-down and outbox | US-19 to US-21 | 04 |
| U-07 | Dry run and read models | US-22, US-23 | 05 |
| U-08 | Console and release harness | US-24 to US-26, US-31 to US-34 | All |

## 5. Approval

| Gate | Approver | Date |
|---|---|---|
| Unit of work plan | Fuad Hasan, under the initial standing instruction to run inception | 2026-12-11 |
| Unit artifacts | Fuad Hasan, under the initial standing instruction to run inception | 2026-12-11 |
| Unit refresh | Fuad Hasan, requested on his behalf | 2026-12-13 |
| Unit gate | Fuad Hasan, requested on his behalf | 2026-12-13 |

BMAD agent: Sofia
