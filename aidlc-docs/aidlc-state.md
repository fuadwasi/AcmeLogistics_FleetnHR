# AI-DLC State Tracking

## Project Information
- **Project**: Project 3 - Acme Logistics Fleet and HR Letters
- **Project Type**: Greenfield
- **Start Date**: 2026-12-11T12:06:35Z
- **Current Stage**: INCEPTION complete; design gate ready for learner review
- **Current Status**: Requirements, stories, workflow plan, application design and units are complete. No feature code exists. The solution skeleton is deferred until the design gate and unit gate are confirmed.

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
- [x] Units Generation

### CONSTRUCTION PHASE
- [ ] Functional Design (per unit)
- [ ] NFR Requirements (per unit)
- [ ] NFR Design (per unit)
- [ ] Infrastructure Design (per unit)
- [ ] Code Generation (per unit)
- [ ] Build and Test

### OPERATIONS PHASE
- [ ] Operations (placeholder)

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
| User stories | `aidlc-docs/inception/requirements/user-stories.md` | Complete, 26 stories |
| QA checkpoints | `aidlc-docs/inception/requirements/qa-checkpoints.md` | Complete |
| Architecture | `aidlc-docs/inception/application-design/architecture.md` | Complete, 7 diagrams |
| ERD | `aidlc-docs/inception/application-design/erd.md` | Complete |
| Components | `aidlc-docs/inception/application-design/components.md` | Complete |
| Component methods | `aidlc-docs/inception/application-design/component-methods.md` | Complete |
| Services | `aidlc-docs/inception/application-design/services.md` | Complete |
| Component dependencies | `aidlc-docs/inception/application-design/component-dependency.md` | Complete |
| Consolidated design | `aidlc-docs/inception/application-design/application-design.md` | Complete |
| Unit of work | `aidlc-docs/inception/application-design/unit-of-work.md` | Complete, 8 units |
| Unit dependencies | `aidlc-docs/inception/application-design/unit-of-work-dependency.md` | Complete |
| Story map | `aidlc-docs/inception/application-design/unit-of-work-story-map.md` | Complete |
| Execution plan | `aidlc-docs/inception/plans/execution-plan.md` | Approved |
| Story plan | `aidlc-docs/inception/plans/story-generation-plan.md` | Approved |
| Design plan | `aidlc-docs/inception/plans/application-design-plan.md` | Approved |
| Unit plan | `aidlc-docs/inception/plans/unit-of-work-plan.md` | Approved |

## Decisions Locked
- **D-01**: A document is valid through the end of its expiry date in Dhaka; expired at the next Dhaka midnight; missing or invalid blocks.
- **D-02**: Rules are data; validate-all-errors; every rule requires English and Bangla templates; per-language conflict key; published versions are immutable.
- **D-03**: Cool-down 30 days default, 1 to 365; same letter is same driver, letter event and subject reference across rule versions.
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
| Application Design | Fuad Hasan, standing instruction | 2026-12-11 | Ready for final review |
| Units Generation | Fuad Hasan, standing instruction | 2026-12-11 | Ready for final review |
| Design gate before code | Learner | Pending | Not yet confirmed in a later input |

## Next Step
Present the inception set for review. If the learner approves, begin the
per-unit construction loop with U-01 Platform foundation. Do not create the
solution skeleton or feature code before that approval.

## Revision History
- **2026-12-13**: Corrected D-01 (future expiry is valid; invalid means missing, unparseable, not after issue, or future issue), D-02 (both languages required; no English-only or Bangla-only rule; warning uses document type None), and D-03 (stable document subject reference; cool-down keyed on driver, event and subject across rule versions). Added tests `Eligibility_WhenExpiryNotAfterIssue_IsBlockedAsInvalid`, `Eligibility_WhenExpiryFuture_IsValid` and `RuleEvaluation_WhenDocumentRerecordedWithSameBusinessKey_DoesNotCreateNewEpisode`, plus checkpoints QA-053, QA-054 and QA-102.
