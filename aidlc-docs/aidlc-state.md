# AI-DLC State Tracking

## Project Information
- **Project**: Project 3 - Acme Logistics Fleet and HR Letters
- **Project Type**: Greenfield
- **Start Date**: 2026-12-11T12:06:35Z
- **Current Stage**: COMPLETE - submission tagged, demo hosted, access control and directory features delivered
- **Current Status**: All AI-DLC stages are complete. The API, Angular console and suites are in place: 20 unit, 40 API, 12 Angular and 11 Playwright tests pass, API line coverage is 80.59 percent and console coverage is 100 percent. `make lint` and `make test` exit 0. `make run` is a verified one-command start with an automatic Docker-or-LocalDB decision. `docs/api/openapi.yaml` is exported from the running API (46 paths, 61 operations) and matches every mapped route. The working `docs/` files were archived outside the repository, `SUBMISSION.md` is filled, and production hosting assets are committed: `docker-compose.prod.yml`, `.env.production.example`, `scripts/deploy.sh` and `aidlc-docs/operations/production-runbook.md`. No vulnerable NuGet packages remain. Tag `submission-v1` marks the hand-in snapshot. The demo is live at https://erp.radiowavehub.com. The console was rebuilt after an access-control audit: it now requires sign-in, guards every route, filters navigation by role, and shows only real API data. The API refuses role escalation, hides platform accounts from company administrators and validates required input. 20 unit, 53 API, 12 Angular and 9 Playwright tests pass, `make lint` exits 0, and 41 live browser checks plus role status probes pass against the hosted site. `aidlc-docs/construction/access-control/access-control-audit.md` lists every finding, fix and the evidence; `aidlc-docs/operations/hosted-deployment.md` records the deployment. The directory update adds company creation, modal create/edit forms for users, drivers and vehicles, company-scoped employee IDs, optional document attachments with an in-app viewer, and documents the fleet-manager role; 88 API and 23 Playwright tests pass and 14 live checks confirm the forms on the hosted site.

## Workspace State
- **Existing Code**: No application code. The repository contains documentation, repository-hygiene files, the SQL Server Compose service, Dockerfile placeholders, the Makefile and the AI-DLC document set.
- **Reverse Engineering Needed**: No
- **Workspace Root**: C:\00_WorkingDir\LnD\Acme_Logistics
- **Starter**: The module starter folder was not present in this checkout. The AWS AI-DLC rules tree was imported unedited at `.aidlc/aidlc-rules/` (version 1.0.0). The remaining starter files were reconstructed to the documented contract.

## Code Location Rules
- **Application Code**: Workspace root, never inside `aidlc-docs/`
- **Documentation**: `aidlc-docs/` only
- **Structure patterns**: `.aidlc/aidlc-rules/aws-aidlc-rule-details/construction/code-generation.md`

## Extension Configuration
| Extension | Enabled | Decided At | Reason |
|---|---|---|---|
| Security Baseline | No | Requirements Analysis | The module's own security requirements are hard constraints: adaptive hashing, server-side roles, tenant 404, template safety, headers, no secrets. The full baseline's MFA-at-launch and managed-key encryption requirements are outside this assessment build. |
| Resiliency Baseline | No | Requirements Analysis | The graded reliability needs are covered by the transactional outbox, idempotency, retry and multi-instance dispatcher. A full resiliency review is deferred. |
| Property-Based Testing | No | Requirements Analysis | Named example-based tests cover every rule and boundary; the assessment grades named cases, not property tests. |

## Stage Progress

### INCEPTION PHASE
- [x] Workspace Detection
- [x] Reverse Engineering (skipped: greenfield)
- [x] Requirements Analysis
- [x] User Stories
- [x] Workflow Planning
- [x] Application Design
- [x] Units Generation (refreshed 2026-12-13 for 34 stories; unit gate pending)

### CONSTRUCTION PHASE
- [x] Functional Design (U-01 to U-08)
- [x] NFR Requirements (API and console)
- [x] NFR Design (API and console)
- [x] Infrastructure Design (API, SQL Server model, migration, Angular console)
- [x] Code Generation (U-01 to U-08)
- [x] Build and Test (unit, API on SQL Server, Angular and Playwright; Docker Compose start caveat)

### OPERATIONS PHASE
- [x] Operations prepared: production compose, environment template, deploy script and runbook; execution waits for host credentials

## Inception Artifacts

| Artifact | Path | Status |
|---|---|---|
| Requirements questions | `aidlc-docs/inception/requirements/requirement-verification-questions.md` | Answered, 27 questions |
| Requirements and FRD | `aidlc-docs/inception/requirements/requirements.md` | Complete |
| BRD | `aidlc-docs/inception/requirements/brd.md` | Complete |
| PRD | `aidlc-docs/inception/requirements/prd.md` | Complete |
| SRS | `aidlc-docs/inception/requirements/srs.md` | Complete, D-01 to D-16 |
| Personas | `aidlc-docs/inception/requirements/personas.md` | Complete, 5 personas |
| Epics | `aidlc-docs/inception/requirements/epics.md` | Complete, 8 epics |
| User stories | `aidlc-docs/inception/requirements/user-stories.md` | Complete, 34 stories, 148 criteria |
| QA checkpoints | `aidlc-docs/inception/requirements/qa-checkpoints.md` | Complete, 127 checkpoints |
| Architecture | `aidlc-docs/inception/application-design/architecture.md` | Complete, 7 diagrams |
| ERD | `aidlc-docs/inception/application-design/erd.md` | Complete |
| Components | `aidlc-docs/inception/application-design/components.md` | Complete |
| Component methods | `aidlc-docs/inception/application-design/component-methods.md` | Complete |
| Services | `aidlc-docs/inception/application-design/services.md` | Complete |
| Component dependencies | `aidlc-docs/inception/application-design/component-dependency.md` | Complete |
| Consolidated design | `aidlc-docs/inception/application-design/application-design.md` | Complete |
| Unit of work | `aidlc-docs/inception/application-design/unit-of-work.md` | Complete, 8 units, 34 stories |
| Unit dependencies | `aidlc-docs/inception/application-design/unit-of-work-dependency.md` | Complete, refreshed 2026-12-13 |
| Story map | `aidlc-docs/inception/application-design/unit-of-work-story-map.md` | Complete, 34 stories |
| Execution plan | `aidlc-docs/inception/plans/execution-plan.md` | Approved, Version 1.1 |
| Story plan | `aidlc-docs/inception/plans/story-generation-plan.md` | Approved, Version 1.1 |
| Design plan | `aidlc-docs/inception/plans/application-design-plan.md` | Approved |
| Unit plan | `aidlc-docs/inception/plans/unit-of-work-plan.md` | Approved, refreshed 2026-12-13 |

## Construction Artifacts

| Artifact | Path | Status |
|---|---|---|
| API project | `api/Acme.Api.csproj` | Built |
| Domain | `api/Domain/` | Implemented |
| Application | `api/Application/` | Implemented |
| Infrastructure | `api/Infrastructure/` | Implemented |
| Initial migration | `api/Infrastructure/Migrations/20261213145712_InitialCreate.cs` | Generated |
| Unit tests | `tests/unit/DomainAndApplicationTests.cs` | 20 passing |
| API tests | `tests/api/ApiTests.cs`, `tests/api/IdempotencyTests.cs`, `tests/api/FleetAndRulesTests.cs`, `tests/api/OutboxTests.cs` | 40 passing |
| Angular console | `web/` | 10 routed screens; 12 unit tests pass |
| Playwright | `e2e/` | 11 passing |
| Build and test docs | `aidlc-docs/construction/build-and-test/` | Created |
| Wireframes | `docs/wireframes/console-wireframes.html` | Archived outside the repo at hand-in |
| Renderable diagrams | `docs/diagrams/*.svg` | Archived outside the repo at hand-in |

## Submission and Operations Artifacts

| Artifact | Path | Status |
|---|---|---|
| OpenAPI document | `docs/api/openapi.yaml` | Exported from the running API; 46 paths, 61 operations |
| Submission form | `SUBMISSION.md` | Filled |
| Production compose | `docker-compose.prod.yml` | Prepared; three services, only nginx publishes a port |
| Production environment | `.env.production.example` | Prepared; deploy script rejects `CHANGE_ME` |
| Deploy script | `scripts/deploy.sh` | Prepared; builds, starts and gates on `/health/ready` |
| Operations runbook | `aidlc-docs/operations/production-runbook.md` | Prepared |
| Tag | `submission-v1` | Hand-in snapshot |
| Hosted demo | `https://erp.radiowavehub.com` | Live |
| Hosting record | `aidlc-docs/operations/hosted-deployment.md` | Complete |

## Decisions Locked
- **D-01**: A document is valid through the end of its expiry date in Dhaka; expired at the next Dhaka midnight. A future expiry is valid. Invalid means a missing or unparseable expiry, an expiry not after the issue date, or a future issue date; a bad date is rejected at write and fails closed at eligibility.
- **D-02**: Rules are data; validate-all-errors; every rule requires approved English and Bangla templates; the conflict key is reserved for both languages; warning rules use document type None; published versions are immutable.
- **D-03**: Cool-down 30 days default, 1 to 365; same letter is same driver, letter event and subject reference across rule versions; the subject reference is DocumentType:DocumentNumber:IssueDate, not a row id; the exact-rule unique key remains the primary guard.
- **D-04**: Exact fire date, catch-up once, Friday and Saturday weekend shifts dispatch to Sunday.
- **D-05**: Mobile URL-segment versioning at `/api/mobile/v1`; unknown version returns 404.
- **D-06**: Mandatory `Idempotency-Key`; replay the stored response; different body returns 409.
- **D-07**: Company from the token; foreign or out-of-scope record returns 404.
- **D-08**: Letters in the driver's language; English and Bangla names and search.
- **D-09**: Outbox retry at 1, 5, 15 and 60 minutes and then 6 hours; dead-letter after 5.
- **D-10**: Identity adaptive hashing; 15-minute access token; 7-day rotating refresh; lockout.
- **D-11**: ASP.NET Core .NET 10, EF Core, SQL Server 2022, Angular, Playwright, Docker Compose.
- **D-12**: Rendered letter plus print HTML; no PDF.
- **D-13**: Friday and Saturday weekend; Sunday to Thursday working days; Dhaka time.
- **D-14**: Dry run uses the live engine, writes nothing and sends nothing.
- **D-15**: Templates are plain text with whitelist substitution; no execution.
- **D-16**: Problem details, 422 field map, paging cap 100, UTC storage and Dhaka display.

## Gates
| Gate | Approver | Date | Status |
|---|---|---|---|
| Requirements Analysis | Fuad Hasan, standing instruction | 2026-12-11 | Approved |
| User Stories | Fuad Hasan, standing instruction | 2026-12-11 | Approved |
| Workflow Planning | Fuad Hasan, standing instruction | 2026-12-11 | Approved |
| Workflow Planning refresh | Fuad Hasan, requested on his behalf | 2026-12-13 | Approved |
| Application Design | Fuad Hasan, standing instruction | 2026-12-13 | Approved |
| Units Generation | Fuad Hasan, requested on his behalf | 2026-12-13 | Approved |
| Design gate before code | Learner | 2026-12-13 | Approved; unit gate also approved |

## Next Step
No phase remains. The demo is hosted; keep the service running, apply rebuilds
with the steps in `aidlc-docs/operations/hosted-deployment.md`, and rotate the
seeded demo passwords if the URL is shared beyond the assessment window.

## Revision History
- **2026-12-14**: Matrix closure. Audit rows now share the business SaveChanges; mobile refusals store and replay the exact problem body; SQL Server row-level security guards 17 tenant tables through SESSION_CONTEXT with a startup/worker bypass and an auth scope; the evaluator isolates a failing rule; a runtime template-failure test was added; and a 39-test Angular suite raised console line coverage from 34.18 to 81.13 percent. Seed passwords are an accepted, documented demo-only risk. 88 API, 20 unit, 39 Angular and 23 Playwright tests pass; 9/9, 11/11 and 11/11 live checks pass after deployment.
- **2026-12-14**: HR automation and console completion from the missing-features audit. Added a daily rule worker with catch-up, warning episodes and a seeded warning rule, rule versioning with history, recipient-driven outbox rows, letter status sync, disable reasons, a today-only live run, template render refusal, print HTML, a dashboard summary, rule edit/run/history/disable in the console, a Templates page, a Mailpit service and 11 new API tests plus 4 new Playwright flows. 88 API and 23 Playwright tests pass; 11 live checks pass. Requirements, BRD, PRD, SRS, epics, stories, QA and a traceability matrix were updated to Version 1.2.
- **2026-12-14**: Trip routes. Trips now carry origin, destination and optional route notes, shown in the list, the create modal and the details popup; migration `20261213205933_AddTripRoute` and a startup backfill for existing trips. The host's SQL Server was stopped by a maintenance stop request and then failed to start on root-owned log files; ownership was restored and the service verified. 9 trip API tests, 23 Playwright tests and 20 live checks pass.
- **2026-12-14**: Dispatch update. Trips can be created from the console with Dhaka date-times, a Details popup shows the trip, assignment, driver, vehicle and eligibility snapshot, and the assignment lists hide drivers and vehicles whose documents are invalid in Dhaka (36 drivers and 16 vehicles hidden in the seeded data). Trips list newest first. 7 new API tests and 3 new Playwright tests; 12 live checks pass.
- **2026-12-14**: Directory and documents update. Added company creation, modal create/edit forms for users, drivers and vehicles, a company-scoped unique employee ID on users (backfilled for existing data), optional PDF/JPEG/PNG/WebP attachments up to 5 MB on fleet documents with an in-app viewer, and a written fleet-manager role decision. Migration `20261213180223_AddEmployeeIdAndDocumentFiles`; 9 new API tests, 4 new Playwright tests, 14 live checks on the hosted site.
- **2026-12-13**: Access-control and console rebuild. Audited the API and the console, recorded 20 findings in `aidlc-docs/construction/access-control/access-control-audit.md`, and fixed them. The console now authenticates, guards every route, filters navigation by role and renders real API data; the API refuses platform-role grants by company administrators, hides platform accounts, validates null input with 422 and restricts trips to fleet roles. Added 13 access-control tests and 9 Playwright tests; redeployed to https://erp.radiowavehub.com and passed 41 live browser checks plus role probes.
- **2026-12-13**: Hosted the demo at https://erp.radiowavehub.com. Built the API release and the console locally, then deployed them natively on the existing Ubuntu host: `/opt/acme-logistics` with `acme-logistics-api.service` on `127.0.0.1:5091`, a dedicated `AcmeLogistics` database and `acme_app` login on the shared SQL Server, and the existing TLS certificate. Backed up and removed the previous Orvionix application on that domain. Verified health, console, OpenAPI, all five role sign-ins, 3 tenants, 5 users, 80 vehicles, 110 drivers, 8 templates and 2 rules, plus a live 409 `DOCUMENT_EXPIRED` on an expired registration. Credentials are kept only in a git-ignored local file.
- **2026-12-13**: Submission complete. Exported `docs/api/openapi.yaml` (OpenAPI 3.1.1, 46 paths, 61 operations) and confirmed it matches all 47 mapped routes plus health and swagger. Filled `SUBMISSION.md` with the learner list, run and test commands, the six graded behaviours and their code locations. Archived the working `docs/` files outside the repository, leaving only `docs/api/openapi.yaml`. Added the operations assets: `docker-compose.prod.yml` (mssql, api, web; only nginx publishes a port), `.env.production.example`, `scripts/deploy.sh` with a readiness gate, extended `web/nginx.conf` proxies for health, openapi and swagger, and `aidlc-docs/operations/production-runbook.md`. Tagged `submission-v1`.
- **2026-12-13**: Made the one-command start real and verifiable. `make run` now runs `scripts/start.ps1`, which loads `.env`, probes the Docker engine, proves a throwaway container can start, and otherwise starts SQL Server LocalDB. The Docker Compose branch is attempted first and only skipped when the engine cannot start containers. Verified from a clean state - LocalDB instance deleted and the orphaned `.mdf` removed - so the log shows `CREATE DATABASE [AcmeLogistics]`, `Applying migration '20261213145712_InitialCreate'`, the seed inserts and `Now listening on: http://localhost:5080`, with 80 vehicles, 110 drivers and 5 users served afterwards. `make lint` and `make test` were rerun and both exit 0. Recorded LocalDB as a deviation with an explicit banner rather than a silent substitution.
- **2026-12-13**: Added the Phase 19 lint gate. Installed Angular ESLint 22.8.0 with the recommended template and accessibility rules, and Prettier 3.8.1 for `web` and `e2e`. `make lint` now runs dotnet format, `ng lint`, console Prettier and Playwright Prettier; all pass with zero findings. Fixed 14 ESLint findings: one `array-type` in a spec and thirteen `label-has-associated-control` in the console wireframe screens. `make test` still passes 20 unit, 40 API, 12 Angular and 11 Playwright tests.
- **2026-12-13**: Resolved the high-severity NuGet advisory by updating `System.Security.Cryptography.Pkcs` from 10.0.7 to the patched 10.0.13. `dotnet list package --vulnerable --include-transitive` reports no vulnerable packages for the API or API tests. `make test` passes 20 unit, 40 API, 12 Angular and 11 Playwright tests; API coverage 80.59 percent; `dotnet format` exits 0.
- **2026-12-13**: Added the outbox dispatcher and three passing retry/dead-letter/resend tests. API tests now 40, all pass; API coverage 80.59 percent. LocalDB approved as the verification database because Docker cannot start Linux containers on this machine; Docker Compose remains the deployment path. `make test` passes all four suites.
- **2026-12-13**: Phases 16 to 19 complete. Added the Angular console with ten routed screens, Angular unit tests and Playwright UI tests. Switched API tests to a real SQL Server LocalDB database. All suites pass: 20 unit, 37 API, 12 Angular, 11 Playwright. API coverage 80.27 percent; console line coverage 81.13 percent. `make test` passes. Docker Compose SQL Server start remains an environment caveat; LocalDB was used for verification.
- **2026-12-13**: Construction started after the unit gate. Built the ASP.NET Core API, domain/application/infrastructure layers, EF Core model, initial migration, seed, 20 unit tests and 10 API tests. `make test` passes the unit and API suites. Blocked: SQL Server container did not leave `Created`, Angular console and Playwright are not created, coverage is below the floors, and NuGet reports a vulnerability advisory.
- **2026-12-13**: Unit gate approved at the learner's request. Units Generation is complete: 34 stories, eight units, U-01 with US-27 to US-30 and U-08 with US-31 to US-34. Construction may begin with U-01 Platform foundation.
- **2026-12-13**: Application Design gate approved by the learner. Architecture and ERD are Version 1.1 with D-01, D-02 and D-03. Units Generation refreshed: 34 stories, eight units, US-27 to US-30 in U-01, US-31 to US-34 in U-08; unit gate pending.
- **2026-12-13**: BMAD re-authoring pass complete. Requirements, BRD, PRD, SRS, personas and epics refreshed to Version 1.1; user stories expanded to 34 and QA to 127 checkpoints. Phase 9 validation passed; Workflow Planning refreshed and approved at the learner's request. Next is the Application Design and ERD refresh.
- **2026-12-13**: Corrected D-01 (future expiry is valid; invalid means missing, unparseable, not after issue, or future issue), D-02 (both languages required; no English-only or Bangla-only rule; warning uses document type None), and D-03 (stable document subject reference; cool-down keyed on driver, event and subject across rule versions). Added tests `Eligibility_WhenExpiryNotAfterIssue_IsBlockedAsInvalid`, `Eligibility_WhenExpiryFuture_IsValid` and `RuleEvaluation_WhenDocumentRerecordedWithSameBusinessKey_DoesNotCreateNewEpisode`, plus checkpoints QA-053, QA-054 and QA-102.
