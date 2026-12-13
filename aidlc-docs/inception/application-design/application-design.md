# Application Design

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Document:** Consolidated application design
**Version:** 1.1
**Date:** 2026-12-13
**Status:** Approved for design
**Owner:** Fuad Hasan, learner

This document consolidates the design set. The detailed documents are:

- `architecture.md` - context, components, six diagrams with text fallbacks,
  security, audit, NFR tactics, SQL Server and deployment.
- `erd.md` - Mermaid ERD, table contract, constraints, indexes, row-level
  security and migration parity.
- `components.md` - component responsibilities and rules.
- `component-methods.md` - high-level method signatures.
- `services.md` - orchestration and transaction boundaries.
- `component-dependency.md` - dependency matrix and data flow.

## 1. Design summary

The system is a modular monolith with clean layers:

- `Acme.Domain` holds entities, invariants, Dhaka date arithmetic and the
  working-day rule.
- `Acme.Application` holds use cases, validation, eligibility, rule conflict,
  cool-down and the whitelist renderer.
- `Acme.Infrastructure` holds EF Core, SQL Server, migrations, row-level
  security, query filters, the outbox, the SMTP adapter and the clock.
- `Acme.Api` holds the HTTP surface, authentication, problem details, paging,
  OpenAPI and health.
- `web` is the Angular console with ten screens and no business rule.
- `tests/unit`, `tests/api` and `e2e` hold the named verification.

## 2. Why this shape

The six graded behaviours are cross-cutting. Eligibility is used by dispatch and
by the mobile start. Idempotency is used by two mobile writes. Rules, templates
and letters share a validation and render path. A modular monolith keeps these
paths in one transaction and one deployable while preserving clear boundaries.
A microservice split would add network failure modes to a problem that is
fundamentally about correctness.

## 3. Key design decisions

| Decision | Choice | Reason |
|---|---|---|
| Tenancy | Shared schema, `TenantId`, query filter, RLS, 404 | Lowest operating cost and two enforcement layers |
| Time | UTC storage, Dhaka evaluation and display | Removes the six-hour boundary error |
| Expiry boundary | Valid through the end of the Dhaka expiry day | Matches the paper meaning and the depot's expectation |
| Mobile | URL versioning and mandatory idempotency | Visible in Swagger and safe on a weak signal |
| Rules | Immutable versions and per-language conflict key | Auditable and duplicate-proof |
| Letters | One letter per episode, shared dry-run engine | Trustworthy preview and no duplicate |
| Delivery | Transactional outbox with backoff and dead-letter | No lost letter and no synchronous mail failure |
| Templates | Plain text and whitelist substitution | No code execution |
| Database | SQL Server 2022 with EF Core migrations | Filtered indexes, RLS and a mature provider |
| Console | Ten screens, display only | Protects graded delivery time |

## 4. Security posture

- Identity adaptive hashing, 15-minute access token, 7-day rotating refresh,
  logout revocation, lockout.
- Server-side role policies; 401 for no token, 403 for a wrong role, 404 for a
  foreign or out-of-scope record.
- Company from the token; body and query company values ignored.
- EF Core query filter plus SQL Server row-level security.
- Append-only audit in the same transaction.
- Whitelist template renderer; HTML encoding.
- Parameterized SQL, input allowlists, body size limit.
- CORS allowlist, security headers, rate limits.
- No secret in source or history; `.env.example` only.

## 5. Reliability posture

- The letter and its outbox row commit together.
- The dispatcher claims with row locks and is safe on more than one instance.
- Retry at 1, 5, 15 and 60 minutes and then 6 hours; dead-letter after the
  maximum.
- Idempotency replays the stored response; a different body is refused.
- Unique keys resolve races for trips, letters and rules.
- Health endpoints expose liveness and readiness.

## 6. Observability

- Structured logs with timestamp, correlation id, level and message.
- Correlation id echoed on every response and stored in audit.
- Dead-letter and pending counts on the dashboard.
- No password, token, full email body or unmasked personal identifier in logs.

## 7. Design gate

| Check | Status |
|---|---|
| Requirements and stories consistent | Yes |
| Architecture with seven diagrams and text fallbacks | Yes |
| ERD with keys, indexes, RLS and migration parity | Yes |
| Corrected decisions D-01, D-02 and D-03 accepted | Yes |
| Components, methods, services and dependencies | Yes |
| Every graded behaviour traced to a design element | Yes |
| No feature code written before this gate | Yes |

## 8. Revision note

**2026-12-13.** Version 1.1 aligns the consolidated design with
`architecture.md` and `erd.md` Version 1.1: D-01 document dates, D-02 bilingual
conflict keys and warning `DocumentType = None`, and D-03 letter `EventType`,
exact-rule key and cool-down index. It records seven Mermaid diagrams, the
34-story and 127-checkpoint set, and the Application Design gate approval.

## 9. Approval

| Gate | Approver | Date |
|---|---|---|
| Application design | Fuad Hasan, under the initial standing instruction to run inception | 2026-12-11 |
| Decision correction and design gate | Fuad Hasan, requested on his behalf | 2026-12-13 |

BMAD agent: Winston
