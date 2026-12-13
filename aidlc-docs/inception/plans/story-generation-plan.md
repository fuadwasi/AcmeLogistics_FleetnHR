# Story Generation Plan

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Stage:** INCEPTION - User Stories, Part 1 Planning and Part 2 Generation
**Version:** 1.1
**Date:** 2026-12-13
**Status:** Approved and complete
**Owner:** Fuad Hasan, learner

## 1. Approach

**Selected approach:** Epic-based hybrid. Stories are grouped by the eight
epics, ordered by dependency, and written as vertical slices with a persona, a
value and Given/When/Then acceptance criteria. Each story has at least one
refusal or edge case.

**Why.** The brief is organised as a graded contract, and the epics map one-to-one
to the delivery units. An epic-based hybrid keeps the trace from brief item to
requirement, story, test and unit short enough for an assessor to follow.

**Alternatives considered.**

| Approach | Benefit | Cost | Decision |
|---|---|---|---|
| User journey | Natural for the console | Weak mapping to the six graded items | Rejected |
| Feature | Close to the API | Splits a graded behaviour across stories | Rejected |
| Persona | Good for language and access | Repeats the same behaviour for each role | Rejected as primary |
| Domain | Good for the data model | Too technical for HR and dispatch readers | Rejected |
| Epic-based hybrid | One epic per capability, one story per behaviour | Slightly more stories | Selected |

## 2. Planning questions and answers

### Question 1
What story format should be used?

A) Persona, action, value, then Given/When/Then acceptance criteria

B) A task list with technical steps

C) A one-line feature description

X) Other (please describe after [Answer]: tag below)

[Answer]: A

### Question 2
How should stories be grouped?

A) By the eight epics and delivery units

B) By screen only

C) By database table

X) Other (please describe after [Answer]: tag below)

[Answer]: A

### Question 3
How detailed should acceptance criteria be?

A) At least three criteria per story, including one refusal or edge case, each with a named test

B) One happy-path criterion per story

C) A narrative paragraph without test names

X) Other (please describe after [Answer]: tag below)

[Answer]: A

### Question 4
How should the graded six be protected?

A) Every graded item has at least one dedicated story and a trace row

B) Rely on the requirements document only

C) Cover them in the console story

X) Other (please describe after [Answer]: tag below)

[Answer]: A

### Question 5
How should Bangla and English be handled in stories?

A) A dedicated template and search story, plus bilingual criteria in driver and letter stories

B) One English-only story

C) A later translation story

X) Other (please describe after [Answer]: tag below)

[Answer]: A

### Question 6
How should the Friday and Saturday weekend appear?

A) A dedicated fire-date and working-day story, plus criteria in the boundary story

B) A note in the SRS only

C) A configuration story with no test

X) Other (please describe after [Answer]: tag below)

[Answer]: A

### Question 7
What is the minimum story count?

A) At least 18

B) Exactly 6, one per graded item

C) No minimum

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## 3. Generation checklist

- [x] Create `personas.md` with five personas.
- [x] Create `epics.md` with eight epics.
- [x] Create `user-stories.md` with 34 stories.
- [x] Give every story a persona, value, priority and epic.
- [x] Give every story at least three Given/When/Then criteria.
- [x] Include a refusal or edge case in every story.
- [x] Name a test for every acceptance criterion.
- [x] Create `qa-checkpoints.md` with the regression set.
- [x] Map every story to a unit in `unit-of-work-story-map.md`.
- [x] Trace every graded item to a story and a test.
- [x] Validate that no acceptance criterion is without a test.
- [x] Update `aidlc-state.md` and `audit.md`.

## 4. Story inventory

| Epic | Stories | Count |
|---|---|---|
| EP-01 Identity and users | US-01, US-02, US-03, US-27, US-28, US-29 | 6 |
| EP-02 Tenancy and audit | US-04, US-05, US-30 | 3 |
| EP-03 Fleet data | US-06, US-07 | 2 |
| EP-04 Document eligibility | US-08, US-10 | 2 |
| EP-05 Assignment gate and dispatch | US-09, US-11 | 2 |
| EP-06 Mobile trips and idempotency | US-12, US-13, US-14, US-15 | 4 |
| EP-07 Rules and letters | US-16, US-17, US-18, US-19, US-20, US-21 | 6 |
| EP-08 Dry run, console and release quality | US-22, US-23, US-24, US-25, US-26, US-31, US-32, US-33, US-34 | 9 |
| Total | 34 | 34 |

## 5. Acceptance criteria standard

Every criterion follows this form:

```text
Given a condition
When an action occurs
Then a measurable outcome is returned
```

The outcome names a status code, a stable code, a stored row, a language, a
count or a test name. A criterion that cannot be observed is rejected.

## 6. Trace check

| Graded item | Dedicated stories | Refusal or edge case |
|---|---|---|
| 01 Expired documents block | US-09, US-10, US-11 | Expired, missing, midnight, between assignment and start |
| 02 Retry never doubles | US-13, US-14, US-15 | Different body, missing key, unknown version |
| 03 No data crossing | US-03, US-04, US-05 | Foreign id 404, body tenant ignored, no-platform-switch |
| 04 Rules, cool-down, language, retry | US-16 to US-21 | Conflict, missing Bangla, cool-down, dead-letter |
| 05 Dry run sends nothing | US-22 | Zero writes, suppression detail, live agreement |
| 06 Templates are text | US-18 | Unknown placeholder, script content, missing value |

## 6. Revision note

**2026-12-13.** Version 1.1 expands the story set from 26 to 34 with US-27 to
US-34 for the sign-in screen contract, the two user-administration guards,
tenant creation and listing, and the ten console screens. EP-01 now has six
stories, EP-02 three, and EP-08 nine. Existing story and test IDs are unchanged.

## 7. Approval

| Gate | Approver | Date |
|---|---|---|
| Story plan | Fuad Hasan, under the initial standing instruction to run inception | 2026-12-11 |
| Generated stories | Fuad Hasan, under the initial standing instruction to run inception | 2026-12-11 |
| Decision correction | Fuad Hasan, requested on his behalf | 2026-12-13 |

BMAD agent: Sofia
