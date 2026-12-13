# Unit of Work Story Map

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Document:** Story-to-unit map
**Version:** 1.1
**Date:** 2026-12-13
**Status:** Unit gate approved; construction ready
**Owner:** Fuad Hasan, learner

Every story is assigned to exactly one delivery unit. A story is done when its
acceptance criteria pass and its named tests are green.

| Story | Name | Unit | Epic | Requirements | QA |
|---|---|---|---|---|---|
| US-01 | Sign in and lockout | U-01 | EP-01 | FR-AUTH-01 to FR-AUTH-03 | QA-010 to QA-012 |
| US-02 | User administration | U-01 | EP-01 | FR-AUTH-04, FR-AUTH-05 | QA-015 to QA-017, QA-019 |
| US-03 | Server-side roles and own-record scope | U-01 | EP-01 | FR-SCP-01, FR-SCP-02 | QA-013, QA-014, QA-018 |
| US-04 | Tenant isolation | U-01 | EP-02 | FR-TEN-01 to FR-TEN-04 | QA-020 to QA-023 |
| US-05 | Audit and explicit tenant switch | U-01 | EP-02 | FR-AUD-01 to FR-AUD-03, FR-SCP-03 | QA-024 to QA-027 |
| US-06 | Record and edit vehicles | U-02 | EP-03 | FR-FLT-01 | QA-030, QA-031 |
| US-07 | Record drivers with Bangla and English names | U-02 | EP-03 | FR-FLT-02, FR-FLT-03, FR-API-03 | QA-032 to QA-035 |
| US-08 | Record and renew documents | U-02 | EP-04 | FR-FLT-04 to FR-FLT-06 | QA-036 to QA-039, QA-162 |
| US-09 | Assignment refused for an expired document | U-03 | EP-05 | FR-ELG-01, FR-ELG-04, FR-ASG-01, FR-ASG-02 | QA-040 to QA-044, QA-052 |
| US-10 | Expiry boundary and invalid dates | U-03 | EP-04 | FR-ELG-02, FR-ELG-03, FR-ELG-07 | QA-045 to QA-048, QA-053, QA-054, QA-163 |
| US-11 | Trip start re-checks eligibility | U-03 | EP-05 | FR-ELG-05, FR-ASG-02, FR-MOB-08 | QA-049 to QA-051 |
| US-12 | One-call driver day | U-04 | EP-06 | FR-MOB-06, FR-MOB-07 | QA-060 to QA-062 |
| US-13 | A retry never doubles a trip | U-04 | EP-06 | FR-MOB-03, FR-MOB-04 | QA-063, QA-064 |
| US-14 | Idempotency conflict and missing key | U-04 | EP-06 | FR-MOB-02, FR-MOB-03 | QA-065, QA-066 |
| US-15 | Completion and versioning | U-04 | EP-06 | FR-MOB-01, FR-MOB-05, FR-MOB-07 | QA-067 to QA-069 |
| US-16 | Author and validate a rule | U-05 | EP-07 | FR-RUL-01, FR-RUL-02 | QA-070 to QA-073 |
| US-17 | Publish, conflict and versioning | U-05 | EP-07 | FR-RUL-03 to FR-RUL-05, FR-TPL-06 | QA-074 to QA-078, QA-164 |
| US-18 | Bilingual, safe templates | U-05 | EP-07 | FR-TPL-01 to FR-TPL-06 | QA-079 to QA-082 |
| US-19 | One letter per cool-down and renewal episode | U-06 | EP-07 | FR-LTR-03, FR-LTR-06 | QA-092 to QA-095, QA-102 |
| US-20 | Outbox retry, dead-letter and resend | U-06 | EP-07 | FR-LTR-01, FR-LTR-02, FR-LTR-04, FR-LTR-05 | QA-090, QA-091, QA-099, QA-100 |
| US-21 | Exact fire date, catch-up and weekend | U-06 | EP-07 | FR-RUL-06 | QA-096 to QA-098 |
| US-22 | Dry run sends nothing | U-07 | EP-08 | FR-DRY-01 to FR-DRY-04 | QA-110 to QA-113 |
| US-23 | Bangla and English search, paging | U-07 | EP-08 | FR-API-02, FR-API-03 | QA-120 to QA-123 |
| US-24 | Error contract, time and OpenAPI | U-08 | EP-08 | FR-API-01, FR-API-04 to FR-API-07 | QA-124 to QA-128 |
| US-25 | Console and Playwright flows | U-08 | EP-08 | FR-CON-01, FR-CON-02 | QA-140 to QA-146 |
| US-26 | One-command build, seed and tests | U-08 | EP-08 | FR-OPS-01 to FR-OPS-04, NFR-13 | QA-001 to QA-008 |
| US-27 | Sign-in screen contract | U-01 | EP-01 | FR-AUTH-06 | QA-147 |
| US-28 | No self-deactivation | U-01 | EP-01 | FR-AUTH-07 | QA-148 |
| US-29 | Last active company administrator | U-01 | EP-01 | FR-AUTH-08 | QA-149 |
| US-30 | Tenant creation and listing | U-01 | EP-02 | FR-TEN-05 | QA-159 to QA-161 |
| US-31 | Users screen | U-08 | EP-08 | FR-CON-03 | QA-150 |
| US-32 | Fleet screens | U-08 | EP-08 | FR-CON-04 to FR-CON-06 | QA-151 to QA-153, QA-162 |
| US-33 | Dispatch and rules screens | U-08 | EP-08 | FR-CON-07, FR-CON-08 | QA-154, QA-155, QA-164 |
| US-34 | Dry run, letters and dashboard screens | U-08 | EP-08 | FR-CON-09 to FR-CON-11 | QA-156 to QA-158 |

## 1. Coverage by unit

| Unit | Stories | Count |
|---|---|---|
| U-01 | US-01, US-02, US-03, US-04, US-05, US-27, US-28, US-29, US-30 | 9 |
| U-02 | US-06, US-07, US-08 | 3 |
| U-03 | US-09, US-10, US-11 | 3 |
| U-04 | US-12, US-13, US-14, US-15 | 4 |
| U-05 | US-16, US-17, US-18 | 3 |
| U-06 | US-19, US-20, US-21 | 3 |
| U-07 | US-22, US-23 | 2 |
| U-08 | US-24, US-25, US-26, US-31, US-32, US-33, US-34 | 7 |

## 2. Graded behaviour coverage

| Brief item | Units | Stories | Checkpoints |
|---|---|---|---|
| 01 Expired documents block | U-02, U-03, U-04 | US-08, US-09, US-10, US-11 | QA-036 to QA-054 |
| 02 Retry never doubles a trip | U-04 | US-12, US-13, US-14, US-15 | QA-060 to QA-069 |
| 03 No data crossing companies | U-01, U-02, U-07 | US-03, US-04, US-05, US-23, US-27, US-28, US-29, US-30 | QA-018 to QA-027, QA-121, QA-147 to QA-149, QA-159 to QA-161 |
| 04 Rules, cool-down, language, retry | U-05, U-06 | US-16, US-17, US-18, US-19, US-20, US-21 | QA-070 to QA-102 |
| 05 Dry run sends nothing | U-07, U-08 | US-22, US-34 | QA-110 to QA-113, QA-156 |
| 06 Templates are text, never code | U-05 | US-18 | QA-079 to QA-082 |

US-31 to US-34 provide the console proof for every graded item. They add no
seventh graded behaviour.

## 3. Unassigned work

None. Every story is assigned. Every graded behaviour has a story and a
checkpoint. Every checkpoint names a test.

## 4. Approval

| Gate | Approver | Date |
|---|---|---|
| Story map | Fuad Hasan, under the initial standing instruction to run inception | 2026-12-11 |
| Unit refresh | Fuad Hasan, requested on his behalf | 2026-12-13 |
| Unit gate | Fuad Hasan, requested on his behalf | 2026-12-13 |

BMAD agent: Sofia
