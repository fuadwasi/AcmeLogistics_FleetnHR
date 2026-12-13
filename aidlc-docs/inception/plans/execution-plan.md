# Execution Plan

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Stage:** INCEPTION - Workflow Planning
**Version:** 1.1
**Date:** 2026-12-13
**Status:** Approved
**Owner:** Fuad Hasan, learner

## 1. Detailed analysis summary

| Item | Finding |
|---|---|
| Project type | Greenfield |
| Request type | New product, system-wide |
| Scope | Identity, tenancy, fleet, eligibility, dispatch, mobile, rules, letters, dry run, console |
| Risk level | High: six graded behaviours, multi-tenant isolation, time-zone boundary, idempotency |
| Rollback complexity | Not applicable before code; construction units are vertical and independently revertible |
| Testing complexity | Complex: unit, integration, API, security, Playwright, coverage and lint |
| Delivery boundary | Inception complete; BMAD re-authoring pass complete; construction starts only after the design gate and unit gate are approved |
| Current document set | 8 Markdown business documents, 8 Excel companions, 34 stories, 148 Given/When/Then criteria, 127 QA checkpoints |

## 2. Change impact

| Area | Impact |
|---|---|
| User-facing | New console with ten screens; new mobile API for drivers |
| Structural | New modular monolith, SQL Server schema and Angular console |
| Data model | 16 tables, row-level security, filtered unique indexes, migrations and seed |
| API | Versioned mobile surface and `/api/v1` administration surface; committed OpenAPI |
| NFR | Tenant isolation, Dhaka time, idempotency, transactional outbox, coverage and lint |
| Security | Identity hashing, JWT and refresh, server-side roles, 404 outside scope, template safety |

## 3. Workflow visualization

```mermaid
flowchart TD
    Start(["Initial request"])
    subgraph INCEPTION["INCEPTION PHASE"]
        WD["Workspace Detection - COMPLETED"]
        RE["Reverse Engineering - SKIPPED"]
        RA["Requirements Analysis - COMPLETED"]
        US["User Stories - COMPLETED"]
        WP["Workflow Planning - COMPLETED"]
        AD["Application Design - COMPLETED"]
        UG["Units Generation - COMPLETED"]
    end
    subgraph CONSTRUCTION["CONSTRUCTION PHASE"]
        FD["Functional Design - EXECUTE"]
        NFRA["NFR Requirements - EXECUTE"]
        NFRD["NFR Design - EXECUTE"]
        ID["Infrastructure Design - EXECUTE"]
        CG["Code Generation - EXECUTE"]
        BT["Build and Test - EXECUTE"]
    end
    subgraph OPERATIONS["OPERATIONS PHASE"]
        OPS["Operations - PLACEHOLDER"]
    end
    Start --> WD
    WD --> RE
    RE --> RA
    RA --> US
    US --> WP
    WP --> AD
    AD --> UG
    UG --> FD
    FD --> NFRA
    NFRA --> NFRD
    NFRD --> ID
    ID --> CG
    CG --> BT
    BT --> OPS
```

Text fallback: the workflow starts at the request, runs Workspace Detection,
skips Reverse Engineering because the workspace is greenfield, then runs
Requirements Analysis, User Stories, Workflow Planning, Application Design and
Units Generation. Construction runs the per-unit design stages, Code Generation
and Build and Test. Operations remains a placeholder.

## 4. Phases to execute

### 4.1 INCEPTION

- [x] Workspace Detection - COMPLETED. Greenfield, no application code.
- [x] Reverse Engineering - SKIPPED. No existing code.
- [x] Requirements Analysis - COMPLETED. Requirements, BRD, PRD and SRS.
- [x] User Stories - COMPLETED. Personas, epics, 34 stories and QA checkpoints.
- [x] Workflow Planning - COMPLETED. This plan, refreshed on 2026-12-13 after the
      BMAD re-authoring pass and validation.
- [x] Application Design - COMPLETED. Architecture, ERD, components, methods,
      services and dependencies; design gate approved 2026-12-13.
- [x] Units Generation - COMPLETED. Eight units refreshed for 34 stories on
      2026-12-13; unit gate pending.

### 4.2 CONSTRUCTION

- [ ] Functional Design - EXECUTE per unit.
  - Rationale: new data models, eligibility arithmetic, rule conflict and
    cool-down need detailed design.
- [ ] NFR Requirements - EXECUTE per unit.
  - Rationale: latency, coverage, security and multi-instance dispatcher.
- [ ] NFR Design - EXECUTE per unit.
  - Rationale: indexes, transaction boundaries, logging and rate limits.
- [ ] Infrastructure Design - EXECUTE per unit.
  - Rationale: SQL Server schema, migrations, Docker and seed.
- [ ] Code Generation - EXECUTE (ALWAYS).
  - Rationale: implement the eight units after plan approval.
- [ ] Build and Test - EXECUTE (ALWAYS).
  - Rationale: unit, API, Playwright, coverage, lint and clean clone.

### 4.3 OPERATIONS

- [ ] Operations - PLACEHOLDER.
  - Rationale: deployment and monitoring are future work in this module.

## 5. Unit sequence

| Wave | Unit | Graded link | Exit |
|---|---|---|---|
| 1 | U-01 Platform foundation | Supports 01, 03 | Sign-in, user CRUD, cross-company 404, audit |
| 2 | U-02 Fleet and documents | Supports 01 | Vehicles, drivers, documents, Dhaka status |
| 3 | U-03 Eligibility and assignment | 01 | Expired document refused with 409, no row |
| 4 | U-04 Mobile and idempotency | 02 | Ten retries produce one trip |
| 5 | U-05 Templates and rules | 04, 06 | Rule publishes, conflict refused, safe render |
| 6 | U-06 Letters and outbox | 04 | One letter per episode, retry and dead-letter |
| 7 | U-07 Dry run and read models | 05 | Dry run writes nothing and agrees with live |
| 8 | U-08 Console and release | All | Ten screens, OpenAPI, coverage, lint, README |

US-27 to US-30 are in U-01 and US-31 to US-34 are in U-08. The unit story map
lists 34 stories as of 2026-12-13; the unit gate is pending.

## 6. Quality gates

| Gate | Evidence |
|---|---|
| Design gate | Approved 2026-12-13; architecture, ERD, components, methods, services and dependencies |
| Unit gate | Pending; eight units, 34 stories, dependency matrix and story map |
| Code plan gate | Per-unit code generation plan approved before code |
| Code gate | Unit builds, tests pass, Swagger demonstrates the unit |
| Build and test gate | `make test`, `make lint`, coverage, clean clone |
| Submission gate | README, SUBMISSION, OpenAPI, no secret, public repository |

## 7. Risks

| Risk | Level | Mitigation |
|---|---|---|
| Dhaka boundary error | High | Boundary table tests and a server-clock test |
| Tenant leak | Critical | Query filter, RLS, per-route 404 tests |
| Idempotency race | High | Unique index, stored response, ten-retry test |
| Duplicate letter | High | Episode unique key, conflict key, cool-down |
| Template injection | Critical | Whitelist renderer, no evaluator, abuse test |
| Weekend scheduling | Medium | Working-day helper and named test |
| Scope creep | Medium | Ten screens, no board, graded six first |
| Environment gaps | Medium | Verify .NET 10, Docker and Make before construction |
| BMAD rewrite reverts D-01, D-02 or D-03 | High | Read-before-write prompts, corrected decisions in every prompt, backup and validation |
| Stale Markdown or Excel after the BMAD pass | Medium | Regenerate all 8 workbooks and rerun the trace after every document change |

## 8. Estimated timeline

| Stage | Working days |
|---|---|
| Construction U-01 to U-04 | 5 to 6 |
| Construction U-05 to U-07 | 4 to 5 |
| Console U-08 and release | 3 to 4 |
| Hardening, tests and submission | 2 |
| Total | 14 to 17 working days |

The estimate assumes one developer and a working Docker environment. The graded
six are complete before console breadth.

## 9. Success criteria

- All six graded behaviours demonstrable in Swagger with seed data.
- 34 stories, 148 Given/When/Then criteria and 127 QA checkpoints remain in step.
- Every acceptance criterion and edge case has a named passing test.
- Unit, API and Playwright suites pass with `make test` and coverage.
- Lint is clean; no secret is in history.
- Architecture and ERD match the migrations.
- The ten console screens work against the API.
- README and SUBMISSION are complete.

## 10. Revision note

**2026-12-13.** Version 1.1 records the BMAD re-authoring pass, the corrected
D-01, D-02 and D-03 decisions, the expanded document set (34 stories, 148
criteria, 127 QA checkpoints), the Phase 9 validation, the Application Design gate
approval, and the Units Generation refresh. Application Design is approved; the
unit gate is pending. No feature code is written before that gate.

## 11. Approval

| Gate | Approver | Date |
|---|---|---|
| Workflow Planning | Fuad Hasan, under the initial standing instruction to run inception | 2026-12-11 |
| Workflow Planning refresh | Fuad Hasan, requested on his behalf | 2026-12-13 |
| Application Design gate | Fuad Hasan, requested on his behalf | 2026-12-13 |
| Units Generation refresh | Fuad Hasan, requested on his behalf | 2026-12-13 |

BMAD agent: Mary
