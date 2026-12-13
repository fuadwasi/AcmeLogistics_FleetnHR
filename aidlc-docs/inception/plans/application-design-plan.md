# Application Design Plan

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Stage:** INCEPTION - Application Design
**Date:** 2026-12-11
**Status:** Approved and complete
**Owner:** Fuad Hasan, learner

## 1. Scope

Produce the component design, method signatures, service orchestration,
dependencies, architecture diagrams and ERD that satisfy the requirements and
the six graded behaviours. No feature code is written in this stage.

## 2. Design questions and answers

### Question 1
What architectural style should the backend use?

A) Modular monolith with clean layers: Domain, Application, Infrastructure, API

B) Microservices per bounded context with a message broker

C) Single-layer ASP.NET Core project with controllers and EF Core together

X) Other (please describe after [Answer]: tag below)

[Answer]: A

### Question 2
How should tenancy be enforced?

A) Company from the token, EF Core global query filter, SQL Server row-level security, 404 outside scope

B) Company passed in each request body

C) A database per company with no shared schema

X) Other (please describe after [Answer]: tag below)

[Answer]: A

### Question 3
How should letter delivery be decoupled from the letter transaction?

A) Transactional outbox in SQL Server, with a hosted dispatcher and retry

B) Synchronous SMTP inside the request

C) A separate message broker in this release

X) Other (please describe after [Answer]: tag below)

[Answer]: A

### Question 4
How should the dry run avoid side effects?

A) Reuse the live evaluation engine with a read-only write policy and an explicit no-write guard

B) A separate preview implementation

C) Create draft letters and delete them afterwards

X) Other (please describe after [Answer]: tag below)

[Answer]: A

### Question 5
How should templates be rendered?

A) Plain-text whitelist substitution with no evaluator and HTML encoding

B) Razor or Scriban templates

C) JavaScript templates in the console

X) Other (please describe after [Answer]: tag below)

[Answer]: A

### Question 6
How should the schema be delivered?

A) Versioned EF Core migrations, an idempotent seed and an ERD that matches the migrations

B) A single SQL script with no migrations

C) EF Core `EnsureCreated` with no migration history

X) Other (please describe after [Answer]: tag below)

[Answer]: A

### Question 7
How should the console be structured?

A) Angular standalone components, ten routed screens, one guard, one refresh interceptor, no business rule

B) A server-rendered MVC console

C) A desktop client

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## 3. Design checklist

- [x] Context and component diagrams with text fallbacks.
- [x] Assignment eligibility sequence with the Dhaka boundary and 409.
- [x] Idempotent trip start sequence with replay and conflict.
- [x] Trip lifecycle state diagram with refused transitions.
- [x] Domain class diagram.
- [x] ERD with tables, keys, relationships, indexes and row-level security.
- [x] Component definitions and responsibilities.
- [x] Method signatures for every component.
- [x] Service orchestration and transaction boundaries.
- [x] Dependency matrix and data flow.
- [x] Security, audit, delivery and NFR tactics.
- [x] SQL Server choice and migration strategy.
- [x] Deployment view.
- [x] Consistency check against requirements and stories.
- [x] No application code written.

## 4. Artifacts

| Artifact | Path |
|---|---|
| Architecture | `aidlc-docs/inception/application-design/architecture.md` |
| ERD | `aidlc-docs/inception/application-design/erd.md` |
| Components | `aidlc-docs/inception/application-design/components.md` |
| Component methods | `aidlc-docs/inception/application-design/component-methods.md` |
| Services | `aidlc-docs/inception/application-design/services.md` |
| Component dependencies | `aidlc-docs/inception/application-design/component-dependency.md` |
| Consolidated design | `aidlc-docs/inception/application-design/application-design.md` |

## 5. Approval

| Gate | Approver | Date |
|---|---|---|
| Application design plan | Fuad Hasan, under the initial standing instruction to run inception | 2026-12-11 |
| Application design artifacts | Fuad Hasan, under the initial standing instruction to run inception | 2026-12-11 |

BMAD agent: Winston
