# Unit of Work Dependencies

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Document:** Unit dependency matrix and delivery order
**Version:** 1.1
**Date:** 2026-12-13
**Status:** Unit gate approved; construction ready
**Owner:** Fuad Hasan, learner

## 1. Dependency matrix

Rows depend on columns.

| Unit | U-01 | U-02 | U-03 | U-04 | U-05 | U-06 | U-07 | U-08 |
|---|---|---|---|---|---|---|---|---|
| U-01 Platform foundation | - |  |  |  |  |  |  |  |
| U-02 Fleet and documents | Yes | - |  |  |  |  |  |  |
| U-03 Eligibility and assignment | Yes | Yes | - |  |  |  |  |  |
| U-04 Mobile and idempotency | Yes | Yes | Yes | - |  |  |  |  |
| U-05 Templates and rules | Yes |  |  |  | - |  |  |  |
| U-06 Letters and outbox | Yes |  |  |  | Yes | - |  |  |
| U-07 Dry run and read models | Yes | Yes | Yes | Yes | Yes | Yes | - |  |
| U-08 Console and release | Yes | Yes | Yes | Yes | Yes | Yes | Yes | - |

No edge changed in this refresh. US-27 to US-30 remain in U-01; US-31 to U-34
remain in U-08. The eight-unit graph and delivery order are unchanged.

## 2. Delivery order

```text
Wave 1  U-01 Platform foundation
Wave 2  U-02 Fleet and documents
Wave 3  U-03 Eligibility and assignment
Wave 4  U-04 Mobile and idempotency
Wave 5  U-05 Templates and rules
Wave 6  U-06 Letters and outbox
Wave 7  U-07 Dry run and read models
Wave 8  U-08 Console and release
```

U-05 can start after U-01 in parallel with U-02 to U-04 if two developers are
available. U-07 depends on U-06 and the read surfaces. U-08 is last because it
needs every API route and the seed.

## 3. Critical path

```text
U-01 -> U-02 -> U-03 -> U-04 -> U-07 -> U-08
U-01 -> U-05 -> U-06 -> U-07 -> U-08
```

The longest path is U-01, U-02, U-03, U-04, U-05, U-06, U-07, U-08. The graded
items 01 to 06 are all reachable on this path; the console and release harness
are last.

## 4. Integration points

| Point | Units | Contract |
|---|---|---|
| Tenant context | U-01 to U-08 | Company from token; query filter and RLS |
| Tenant provisioning | U-01, U-08 | Platform-admin create and list; audited; duplicate code 409 |
| Sign-in and guards | U-01, U-08 | Token, lockout, deactivation, self and last-admin refusals |
| Screen contract | U-08 | Ten screens display API decisions; no recompute |
| Audit | U-01 to U-08 | Same-transaction append-only write |
| Eligibility | U-02, U-03, U-04, U-07 | One decision object and snapshot |
| Trip state | U-03, U-04 | One state machine used by console and mobile |
| Template renderer | U-05, U-06, U-07 | One whitelist renderer |
| Rule conflict | U-05, U-06, U-07 | One conflict key table |
| Evaluation engine | U-06, U-07 | Live and dry run share one engine |
| Outbox | U-06, U-08 | Dispatcher and dashboard counts |
| OpenAPI | U-01 to U-08 | Exported after each route change |

## 5. Risks by unit

| Unit | Risk | Mitigation |
|---|---|---|
| U-01 | Tenant leak in a raw query | Query filter, RLS, per-route tests |
| U-01 | Weak password storage | Identity adaptive hashing and review |
| U-01 | Self or last-admin guard bypassed | API tests on both 409 codes |
| U-01 | Tenant created without audit or with a duplicate code | One transaction and a unique code index |
| U-02 | Bangla corruption | `nvarchar`, UTF-8 round-trip test |
| U-02 | Invalid document date enters the system | 422 at write; future expiry accepted |
| U-03 | UTC and Dhaka boundary | Boundary table tests on both sides of midnight |
| U-03 | Assignment row written on refusal | Transaction test asserts zero rows |
| U-04 | Idempotency implemented as a key only | Store request hash and response; replay test |
| U-04 | Race between two retries | Unique index and replay on conflict |
| U-05 | Conflict key misses a language | One key per required language, English and Bangla |
| U-05 | Template executes code | Whitelist renderer; no evaluator |
| U-06 | Duplicate letter | Exact-rule unique key and cool-down |
| U-06 | Lost email | Transactional outbox and dead-letter |
| U-07 | Dry run drifts from live | One engine and a read-only guard |
| U-08 | Console recomputes a rule | Display-only review and Playwright |
| U-08 | Screen count or accessibility drifts | 10 of 10 Playwright and WCAG 2.1 AA review |
| U-08 | Clean clone fails | Make targets and Docker Compose verified early |

## 6. Approval

| Gate | Approver | Date |
|---|---|---|
| Unit dependencies | Fuad Hasan, under the initial standing instruction to run inception | 2026-12-11 |
| Unit refresh | Fuad Hasan, requested on his behalf | 2026-12-13 |
| Unit gate | Fuad Hasan, requested on his behalf | 2026-12-13 |

BMAD agent: Sofia
