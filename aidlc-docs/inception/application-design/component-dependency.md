# Component Dependencies

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Document:** Dependency matrix and data flow
**Version:** 1.0
**Date:** 2026-12-11
**Status:** Approved for design
**Owner:** Fuad Hasan, learner

## 1. Dependency matrix

Rows depend on columns. `C` means a compile-time or call dependency; `D` means a
data dependency through SQL Server; `E` means an event or queue hand-off.

| From / To | Identity | Tenant | Audit | Fleet | Eligibility | Dispatch | Mobile | Templates | Rules | Letters | Outbox | Dry Run |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Identity | - | C | C |  |  |  |  |  |  |  |  |  |
| Tenant | C | - | C |  |  |  |  |  |  |  |  |  |
| Audit | C | C | - |  |  |  |  |  |  |  |  |  |
| Fleet | C | C | C | - |  |  |  |  |  |  |  |  |
| Eligibility |  | C |  | D | - |  |  |  |  |  |  |  |
| Dispatch | C | C | C | D | C | - |  |  |  |  |  |  |
| Mobile | C | C | C | D | C | C | - |  |  |  |  |  |
| Templates | C | C | C |  |  |  |  | - |  |  |  |  |
| Rules | C | C | C |  |  |  |  | C | - |  |  |  |
| Letters | C | C | C | D |  |  |  | C | C | - | C |  |
| Outbox |  | C | C |  |  |  |  |  |  | D | - |  |
| Dry Run | C | C |  | D | C |  |  | C | C | C |  | - |

## 2. Module dependency rules

1. Domain has no dependency on Application, Infrastructure, API or any framework.
2. Application depends on Domain and on interfaces it owns.
3. Infrastructure implements the interfaces and depends on Application and
   Domain.
4. API depends on Application and Infrastructure; it never contains a business
   rule.
5. Console depends only on the API contract.
6. Tests depend on the layer they test; API tests use the real host and SQL
   Server.
7. A cycle in the matrix is a defect.

## 3. Data flow

### 3.1 Fleet to eligibility

```text
Vehicle and Driver records
  -> active Document rows for licence, registration and insurance
  -> EligibilityService at the action instant in Dhaka
  -> decision with document list and statuses
  -> assignment snapshot
```

### 3.2 Assignment to mobile

```text
Assignment and Trip rows
  -> Mobile day projection
  -> driver phone
  -> start with Idempotency-Key
  -> TripService and EligibilityService
  -> trip transition, snapshot, idempotency record, audit
  -> stored response
```

### 3.3 Templates and rules to letters

```text
Approved LetterTemplate rows by code and language
  -> LetterRule with event, document type, offset, cool-down and a fixed driver-preferred language policy
  -> publish validation and conflict keys
  -> evaluation at the fire date
  -> rendered letter in the driver's language
  -> outbox rows
  -> SMTP adapter
```

### 3.4 Dry run

```text
Published rule and date range
  -> same evaluation engine
  -> read-only candidate list and suppression list
  -> counts and reasons
  -> no letter, outbox, suppression or attempt row
```

### 3.5 Audit

```text
Every write use case
  -> AuditService in the same transaction
  -> tenant, actor, entity, action, before, after, UTC, correlation
  -> append-only store
```

## 4. Communication patterns

| Pattern | Use |
|---|---|
| Synchronous request and response | Console and phone to API |
| In-process service call | API use case to Application service |
| Transactional write | Assignment, trip, rule, letter |
| Outbox and hosted dispatcher | Letter email |
| Background scheduled job | Daily rule evaluation |
| Read-only shared engine | Dry run |
| Append-only audit | Every material change |

There is no message broker in this release. The outbox is the only asynchronous
channel, and it is stored in SQL Server. This keeps the deployment small and the
graded behaviours easy to demonstrate.

## 5. Coupling risks

| Risk | Control |
|---|---|
| Controller grows business logic | Code review and unit tests on Application services |
| Eligibility duplicated in the console | Console displays the API decision only |
| Dry run diverges from live | One engine and a read-only write policy |
| Letter sent before stored | Same transaction for letter and outbox |
| Tenant leak in a raw query | Query filter, RLS, per-route tests |
| Template executes code | Whitelist renderer; no evaluator dependency |
| Idempotency race | Unique index and replay on conflict |
| Rule publish race | Unique conflict key index |
| Outbox double send | Row lock and status transition |

## 6. Approval

| Gate | Approver | Date |
|---|---|---|
| Component dependencies | Fuad Hasan, under the initial standing instruction to run inception | 2026-12-11 |

BMAD agent: Winston
