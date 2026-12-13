# Architecture

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Document:** Application architecture
**Version:** 1.0
**Date:** 2026-12-11
**Status:** Approved for design
**Owner:** Fuad Hasan, learner
**Design gate:** Required before any feature code

## 1. Purpose and constraints

The architecture must make six behaviours easy to prove:

1. An expired licence, registration or insurance blocks assignment and trip
   start in Dhaka time.
2. A versioned mobile API where a retry never doubles a trip.
3. No data crosses client companies; a foreign identifier returns 404.
4. HR rules are data, send one letter per cool-down in the driver's language,
   and retry on mail failure.
5. A dry run sends nothing.
6. Templates are text and never execute.

The stack is ASP.NET Core on .NET 10, Entity Framework Core, SQL Server 2022,
Angular standalone components and Playwright. SQL Server runs through Docker
Compose locally. The API and console each have a Dockerfile and a
`.dockerignore`.

## 2. System context

```mermaid
flowchart LR
    Console["Angular console"] --> Api["ASP.NET Core API"]
    Phone["Driver phone client"] --> Api
    Swagger["Swagger UI"] --> Api
    Api --> Db[("SQL Server 2022")]
    Api --> Dispatcher["Outbox dispatcher"]
    Dispatcher --> Mail["SMTP relay or capture server"]
    Api --> Health["Health endpoints"]
```

Text fallback: the Angular console, the driver phone client and Swagger call the
API over HTTPS JSON. The API reads and writes SQL Server. A hosted dispatcher
inside the API claims outbox rows and sends them through the SMTP adapter.
Health endpoints expose liveness and readiness.

## 3. Component view

```mermaid
flowchart TB
    subgraph Api["ASP.NET Core API"]
        Auth["Identity, users, roles"]
        Tenant["Tenant context and audit"]
        Fleet["Fleet and documents"]
        Elig["Eligibility service"]
        Assign["Assignment and trips"]
        Mobile["Mobile v1 and idempotency"]
        Rules["Templates and rules"]
        Letters["Letters, dry run and outbox"]
        Jobs["Rule evaluator and dispatcher"]
    end
    Auth --> Tenant
    Tenant --> Fleet
    Fleet --> Elig
    Elig --> Assign
    Assign --> Mobile
    Tenant --> Rules
    Rules --> Letters
    Mobile --> Letters
    Jobs --> Elig
    Jobs --> Letters
```

Text fallback: Identity and roles feed the tenant context. The tenant context
scopes fleet, documents, eligibility, assignment, rules and letters. Eligibility
feeds assignment; assignment feeds the mobile surface. Templates and rules feed
letters and dry run. The background evaluator uses eligibility and letters; the
dispatcher drains the outbox.

## 4. Module boundaries

| Layer | Project | Responsibility | Must not |
|---|---|---|---|
| Domain | `Acme.Domain` | Entities, value objects, invariants, Dhaka date arithmetic, working-day rule | Reference EF Core, ASP.NET, HTTP or SQL |
| Application | `Acme.Application` | Use cases, validation, eligibility, rule validation, conflict, cool-down, renderer | Know about controllers, SQL or SMTP |
| Infrastructure | `Acme.Infrastructure` | EF Core, SQL Server, migrations, RLS, query filters, outbox, SMTP adapter, clock | Contain business decisions |
| API | `Acme.Api` | Controllers or minimal APIs, auth, problem details, paging, OpenAPI, health | Compute eligibility, conflict or cool-down |
| Console | `web` | Ten screens, route guard, token refresh, display | Recompute a server decision |
| Tests | `tests/unit`, `tests/api`, `e2e` | Named rule, API and UI tests | Share a database between parallel runs without isolation |

Dependency direction: API depends on Application and Infrastructure; Application
depends on Domain; Infrastructure depends on Application and Domain; Domain
depends on nothing.

## 5. Assignment eligibility sequence

```mermaid
sequenceDiagram
    autonumber
    participant C as Console
    participant A as API
    participant T as TenantContext
    participant E as EligibilityService
    participant D as SQL Server
    C->>A: POST /api/v1/assignments
    A->>T: Resolve company and role from token
    T-->>A: company, user, role
    A->>E: Evaluate driver, vehicle and planned start
    E->>E: Convert instant to Asia/Dhaka
    E->>D: Load active licence, registration and insurance
    D-->>E: expiry dates and statuses
    alt missing or expired
        E-->>A: Blocked with document details
        A-->>C: 409 DOCUMENT_EXPIRED problem details
    else all valid
        E-->>A: Eligible snapshot
        A->>D: Insert assignment, snapshot and audit in one transaction
        D-->>A: committed
        A-->>C: 201 Created
    end
```

Text fallback: the console posts an assignment. The API resolves company and
role from the token, converts the planned start to Dhaka, loads the active
licence, registration and insurance, and either returns 409 with the failing
document or writes the assignment, its eligibility snapshot and the audit row in
one transaction and returns 201.

## 6. Idempotent trip start sequence

```mermaid
sequenceDiagram
    autonumber
    participant P as Phone
    participant M as Mobile API
    participant I as IdempotencyStore
    participant T as TripService
    participant D as SQL Server
    P->>M: POST /api/mobile/v1/trips/42/start with key K
    M->>I: Find company, actor and K
    alt key exists and hash matches
        I-->>M: stored status and body
        M-->>P: replay stored response
    else key exists and hash differs
        I-->>M: conflict
        M-->>P: 409 IDEMPOTENCY_CONFLICT
    else key is new
        M->>T: Re-check eligibility and start the trip
        T->>D: Transaction: trip, snapshot, idempotency and audit
        D-->>T: committed
        T-->>M: response
        M-->>P: 200 and stored response
    end
```

Text fallback: the phone sends a start with an idempotency key. If the key exists
and the request hash matches, the API replays the stored response. If the key
exists with a different hash, it returns 409 and changes nothing. If the key is
new, it re-checks eligibility, writes the trip transition, snapshot, idempotency
record and audit in one transaction, and stores the response for replay.

## 7. Trip lifecycle

```mermaid
stateDiagram-v2
    [*] --> Planned
    Planned --> Assigned: assignment created
    Assigned --> InProgress: eligible start
    Planned --> Cancelled: cancel
    Assigned --> Cancelled: cancel
    InProgress --> Completed: complete
    InProgress --> Cancelled: cancel by fleet manager
    Assigned --> Assigned: start refused
    Completed --> [*]
    Cancelled --> [*]
```

Text fallback: a trip starts planned. An assignment moves it to assigned. An
eligible start moves it to in progress. Completion moves it to completed. A
cancel moves a planned, assigned or in-progress trip to cancelled. A refused
start leaves an assigned trip assigned. Completed and cancelled are terminal.

## 8. Domain model

```mermaid
classDiagram
    class Tenant {
        +Guid Id
        +string Code
        +string Name
    }
    class User {
        +Guid Id
        +Guid TenantId
        +string Email
        +string Role
        +bool IsActive
    }
    class Driver {
        +Guid Id
        +Guid TenantId
        +string Code
        +string NameEn
        +string NameBn
        +string PreferredLanguage
    }
    class Vehicle {
        +Guid Id
        +Guid TenantId
        +string Registration
        +bool IsActive
    }
    class Document {
        +Guid Id
        +Guid TenantId
        +string DocumentType
        +Guid OwnerId
        +DateOnly ExpiryDate
        +bool IsActive
    }
    class Trip {
        +Guid Id
        +Guid TenantId
        +string Status
        +DateTime PlannedStartUtc
    }
    class Assignment {
        +Guid Id
        +Guid TenantId
        +Guid TripId
        +Guid DriverId
        +Guid VehicleId
        +string EligibilitySnapshot
    }
    class LetterTemplate {
        +Guid Id
        +Guid TenantId
        +string Code
        +string Language
        +int Version
        +bool IsApproved
    }
    class LetterRule {
        +Guid Id
        +Guid TenantId
        +Guid RuleKey
        +int Version
        +string Status
        +int OffsetDays
        +int CoolDownDays
    }
    class Letter {
        +Guid Id
        +Guid TenantId
        +Guid DriverId
        +Guid RuleKey
        +string SubjectReference
        +string Language
        +string Status
    }
    class OutboxMessage {
        +Guid Id
        +Guid TenantId
        +Guid LetterId
        +int Attempts
        +string Status
    }
    class IdempotencyRecord {
        +Guid Id
        +Guid TenantId
        +Guid ActorId
        +string Key
        +string RequestHash
        +int ResponseStatus
    }
    class AuditEntry {
        +Guid Id
        +Guid TenantId
        +Guid ActorId
        +string Entity
        +string Action
        +DateTime OccurredUtc
    }
    Tenant "1" --> "*" User
    Tenant "1" --> "*" Driver
    Tenant "1" --> "*" Vehicle
    Driver "1" --> "*" Document
    Vehicle "1" --> "*" Document
    Tenant "1" --> "*" Trip
    Trip "1" --> "0..1" Assignment
    Driver "1" --> "*" Assignment
    Vehicle "1" --> "*" Assignment
    Tenant "1" --> "*" LetterTemplate
    Tenant "1" --> "*" LetterRule
    LetterTemplate "1" --> "*" LetterRule
    Letter "*" --> "1" LetterRule
    Letter "1" --> "*" OutboxMessage
    Tenant "1" --> "*" AuditEntry
```

Text fallback: a tenant owns users, drivers, vehicles, trips, templates, rules,
letters and audit entries. A driver and a vehicle each own documents. A trip has
zero or one active assignment, which references one driver and one vehicle. A
letter template family feeds rules; a letter references one rule version and one
driver; an outbox message belongs to one letter.

## 9. Tenancy and security architecture

| Control | Implementation |
|---|---|
| Company source | Claim in the validated JWT; never a request value |
| Query scope | EF Core global query filter on `TenantId` |
| Database scope | SQL Server row-level security with `SESSION_CONTEXT` |
| Object scope | Per-route check that the record belongs to the caller's company; driver own-record filter |
| Foreign identifier | 404 with a generic problem body |
| Platform admin | Explicit switch endpoint, audit row, scoped connection |
| Authentication | Identity adaptive hashing, 15-minute JWT, 7-day rotating refresh, logout revocation, lockout |
| Roles | Server-side policies for platform admin, company admin, fleet manager, HR officer, driver |
| Console | Hides actions for convenience only; server still enforces |
| CORS | Allowlist of the console origin; no wildcard on authenticated routes |
| Headers | HSTS, CSP, nosniff, frame denial, referrer policy |
| Input | Type, length, format and allowlist; parameterized SQL; body size limit |
| Templates | Plain text, whitelist substitution, no evaluator, HTML encode |
| Errors | Problem details with stable code; no stack trace or internal path |
| Rate limits | Login, refresh and letter-triggering endpoints |
| Secrets | `.env.example` placeholders, `.env` ignored, no secret in history |

## 10. Audit architecture

- An EF Core interceptor and explicit business-event calls write audit.
- The audit row is written in the same transaction as the change.
- The application role has insert permission only; no update or delete.
- The row carries company, actor, entity, entity id, action, before, after, UTC
  instant and correlation id.
- Audit query is paged and scoped to the caller's company.
- A platform administrator reads another company's audit only after an explicit
  switch, which is itself audited.

## 11. Letter and outbox architecture

1. The rule evaluator selects subjects whose fire date has arrived and which
   have no letter for the episode.
2. It checks the cool-down and records a suppression with a reason and a lift
   date if the episode is inside the window.
3. It renders the approved template in the driver's language using a whitelist
   substitution.
4. It writes the immutable letter, the outbox rows and the audit row in one
   transaction.
5. The dispatcher claims a batch with row locks, sends through the SMTP adapter,
   and records success or failure.
6. A failure schedules the next attempt at 1, 5, 15 and 60 minutes and then 6
   hours. After the maximum it dead-letters with the last error.
7. HR resends a dead letter through the API; the resend is audited.

The dispatcher is safe on more than one instance because it claims rows with an
update lock and a status transition.

## 12. NFR tactics

| NFR | Tactic |
|---|---|
| Eligibility under 100 ms | Indexed active-document lookup by company, owner and type; no network call in the decision; snapshot written once |
| Reads under 300 ms | Projection queries, paging, covering indexes, no lazy loading |
| Writes under 800 ms | Single transaction per use case, outbox instead of synchronous email |
| 20 mobile writes per second | Idempotency unique index, short transaction, row-level lock only on the trip |
| Multi-instance dispatcher | Claim with row lock and status transition; retry is idempotent |
| Coverage | Domain logic kept out of controllers and EF queries |
| Bangla fidelity | `nvarchar`, UTF-8 end to end, round-trip tests |
| Audit integrity | Same-transaction write, insert-only grant |
| Reproducibility | Docker Compose, migrations, idempotent seed, one-command Make targets |
| Observability | Structured logs with correlation id, health endpoints, dead-letter count |

## 13. SQL Server design and migrations

**Why SQL Server.** The assessment environment and the starter already provide
it. It gives filtered unique indexes for the rule conflict key and the
one-letter key, row-level security as a second isolation layer, `rowversion` for
concurrency, `datetime2(3)` for UTC, `nvarchar` for Bangla and a mature EF Core
provider.

**Migration strategy.** Every schema change is a versioned EF Core migration in
`Acme.Infrastructure`. Migrations apply to an empty and an existing database.
The seed is idempotent. The ERD in `erd.md` is the schema truth and must match
the migrations table by table. A mismatch is a defect.

**Storage rules.** `nvarchar` for user text, `datetime2(3)` for UTC instants,
`decimal(18,2)` for any future money, `rowversion` on mutable aggregates,
`TenantId` first in composite indexes, Unicode-safe collation, insert-only audit
permissions.

## 14. Deployment view

```mermaid
flowchart TB
    Dev["Operator workstation"] --> Stack["Docker Compose"]
    subgraph Stack["Docker Compose"]
        Web["web container: nginx and Angular"]
        ApiC["api container: ASP.NET Core"]
        DbC["mssql container: SQL Server 2022"]
    end
    Web --> ApiC
    ApiC --> DbC
    ApiC --> Mail["SMTP relay or MailHog"]
```

Text fallback: the operator runs Docker Compose. The web container serves the
Angular console through nginx and proxies API calls. The API container connects
to the SQL Server container and to an SMTP relay or a local capture server.

## 15. Decision trace

| Decision | Where enforced |
|---|---|
| D-01 expiry boundary | Domain Dhaka date helper, eligibility service, boundary tests |
| D-02 rule validation and conflict | Application rule validator, conflict key table, publish use case |
| D-03 cool-down and same letter | Letter unique key, suppression check, episode key |
| D-04 fire date and weekend | Evaluation query, Dhaka calendar, working-day helper |
| D-05 mobile versioning | Route segment, 404 for unknown version |
| D-06 idempotency | Mobile filter, idempotency store, replay and conflict |
| D-07 tenancy and 404 | Tenant claim, query filter, RLS, route checks |
| D-08 language and search | Template family, driver language, Unicode search |
| D-09 delivery retry | Outbox dispatcher and retry policy |
| D-10 authentication | Identity, JWT, refresh rotation, lockout |
| D-11 stack and database | Project layout and migrations |
| D-12 letter output | Rendered body plus print HTML |
| D-13 weekend | Working-day helper and weekend test |
| D-14 dry run | Shared evaluation engine with a read-only context |
| D-15 template safety | Whitelist renderer and HTML encoding |
| D-16 API conventions | Problem details, paging, UTC and Dhaka display |

## 16. Design gate checklist

- [x] Context and component diagrams are present with text fallbacks.
- [x] Assignment eligibility sequence shows the Dhaka boundary and 409.
- [x] Idempotent start sequence shows replay and conflict.
- [x] Trip lifecycle shows refused transitions.
- [x] Domain model covers tenant, driver, vehicle, document, trip, assignment,
      rule, template and letter.
- [x] ERD is in `erd.md` and will be matched to the first migration.
- [x] Module boundaries, security, audit, delivery and NFR tactics are stated.
- [x] SQL Server choice and migration strategy are stated.

## 17. Approval

| Gate | Approver | Date |
|---|---|---|
| Application design | Fuad Hasan, under the initial standing instruction to run inception | 2026-12-11 |

BMAD agent: Winston
