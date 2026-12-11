# Project 3 - Action Plan: Acme Logistics Fleet and HR Letters

**Status:** Ready for execution
**Date:** 2026-12-11
**Repository:** `Acme_Logistics`
**Working document:** This plan lives in `docs/` while the project is built. It is not a submission artifact and is removed at Phase 12. The documents the checker reads are the `aidlc-docs/` set described in section 6.

## 1. Inputs and authority

| Input | Path | Role |
|---|---|---|
| Project brief | `docs/hr-question-paper-project-3.md` | The assessed contract |
| Common instructions | Provided with the module; working copy held outside this repository | Mandatory process and submission rules |
| Assessment rules | `docs/erp-assessment-dos-and-donts 2.srt` | Pass or fail conditions |
| Compiled requirements | `docs/project-3-requirements.md` | Working requirement baseline |
| Locked decisions | `docs/project-3-scope-decisions.md` | Console scope, trigger semantics, cool-down |

Order of authority when two inputs disagree: the brief, then the common instructions, then the assessment rules, then the compiled requirements, then the locked decisions. The locked decisions only resolve points the brief leaves open.

## 2. Current state

| Item | State |
|---|---|
| Repository | `Acme_Logistics`, branch `main`, two commits, docs only |
| Application code | None |
| Starter folder | Not present: no `.aidlc/` rules, no `aidlc-docs/` templates, no `.gitignore`, no `Makefile.example`, no `SUBMISSION.md` |
| Requirement baseline | Present as working documents in `docs/` |
| Decisions | `D-12` console scope, `D-13` exact fire date, `D-14` 30-day cool-down, all locked |
| Graded scope | The six brief behaviours, plus Angular sign-in and user CRUD |

The missing starter is the only thing that blocks Phase 0. Everything from Phase 1 onward depends on it.

## 3. Prerequisites before Phase 0

| # | Prerequisite | Owner | Why it blocks |
|---|---|---|---|
| 1 | Provide the starter folder shipped with the module, containing `.aidlc/aidlc-rules/aws-aidlc-rules/core-workflow.md`, the `aidlc-docs/` file set, `.gitignore`, `Makefile.example` and `SUBMISSION.md` | Learner | The checker reads the starter's file names and folders; the rules file must not be recreated or edited |
| 2 | Create a public GitHub repository from that starter | Learner | The paper requires a public repo, and the SRT checks it stays public until results |
| 3 | Confirm project-3 is the assigned project | Trainer already assigned it | Prevents building the wrong paper |
| 4 | Confirm the local database choice: SQL Server through Docker Compose, or a local instance | Learner | Affects the one-command start and the README |

Until prerequisite 1 exists, Phases 1 to 12 cannot start. The plan below is written so that the documents in Phases 2 to 4 can be drafted in parallel and copied into the starter's `aidlc-docs/` once it arrives.

## 4. Stack and repository layout

### 4.1 Stack

| Part | Choice | Permitted name for SUBMISSION.md |
|---|---|---|
| API | ASP.NET Core on .NET 10, Entity Framework Core, SQL Server 2022 | `dotnet` |
| Web console | Angular, standalone components | `angular` |
| UI tests | Playwright | `playwright` |

### 4.2 Layout

```text
Acme_Logistics/
  .aidlc/                     starter, rules never edited
  .gitignore                  starter, kept and verified
  .env.example                every setting, no secret
  aidlc-docs/                 all business documents and Excel companions
    inception/
      requirements/
        requirements.md
        brd.md
        prd.md
        srs.md
        personas.md
        epics.md
        user-stories.md
        qa-checkpoints.md
      application-design/
        architecture.md
        erd.md
    brd.xlsx
    prd.xlsx
    srs.xlsx
    personas.xlsx
    epics.xlsx
    user-stories.xlsx
    qa-checkpoints.xlsx
  api/                        ASP.NET Core solution
    Dockerfile
    .dockerignore
    openapi.yaml              exported contract, under four folders deep
  web/                        Angular application
    Dockerfile
    .dockerignore
  tests/
    unit/
    api/
  e2e/                        Playwright project with its own config
  _bmad/                      committed, as the paper requires
  docker-compose.yml
  Makefile                    install and test targets
  README.md                   at least 150 words, Setup, Usage, Test
  SUBMISSION.md               filled YAML block
  docs/                       working inputs and this plan only
    api/openapi.yaml          submission copy, kept at cleanup
```

`docs/api/openapi.yaml` is a submission artifact and survives cleanup; the rest of `docs/` is working material and leaves the repository at Phase 12.

## 5. Execution order at a glance

```text
Phase 0   starter, repository, hygiene
Phase 1   AI-DLC initialization and gates
Phase 2   requirements, BRD, PRD, functional requirements, SRS
Phase 3   personas, epics, user stories, acceptance criteria, QA checkpoints
Phase 4   architecture, UML diagrams, ERD
Phase 5   solution skeleton, database, seed, authentication
Phase 6   fleet data and eligibility
Phase 7   mobile API and idempotency
Phase 8   rules, templates, letters, dry run, outbox
Phase 9   Angular console
Phase 10  tests, coverage, linters
Phase 11  OpenAPI, README, SUBMISSION
Phase 12  cleanup and final audit
Phase 13  hand-in
```

## 6. Document plan

The paper fixes the document set and the starter fixes the file names. The table below is the exact set the checker reads.

| # | Document | Path | BMAD agent | Contents | Excel |
|---|---|---|---|---|---|
| 1 | Requirements | `aidlc-docs/inception/requirements/requirements.md` | Mary | Scope, actors, functional requirements with IDs, constraints, assumptions, open questions | `aidlc-docs/requirements.xlsx` |
| 2 | BRD | `aidlc-docs/inception/requirements/brd.md` | Mary | Business context, objectives, business requirements, business rules, risks, traceability | `aidlc-docs/brd.xlsx` |
| 3 | PRD | `aidlc-docs/inception/requirements/prd.md` | John | Product scope, roles, features, journeys, screen inventory, phases | `aidlc-docs/prd.xlsx` |
| 4 | FRD | `aidlc-docs/inception/requirements/requirements.md`, functional half | Mary | Functional behaviour per feature, inputs, outputs, rules, error cases | `aidlc-docs/requirements.xlsx` |
| 5 | SRS | `aidlc-docs/inception/requirements/srs.md` | John | Functional and non-functional requirements, interfaces, data, decisions with reasons | `aidlc-docs/srs.xlsx` |
| 6 | Personas | `aidlc-docs/inception/requirements/personas.md` | Sally | Fleet manager, HR officer, driver, administrator, assessor | `aidlc-docs/personas.xlsx` |
| 7 | Epics | `aidlc-docs/inception/requirements/epics.md` | Sofia | 8 epics mapped to features and requirements | `aidlc-docs/epics.xlsx` |
| 8 | User stories | `aidlc-docs/inception/requirements/user-stories.md` | Sofia | At least 18 stories, each with Given/When/Then acceptance criteria | `aidlc-docs/user-stories.xlsx` |
| 9 | QA checkpoints | `aidlc-docs/inception/requirements/qa-checkpoints.md` | Sofia | Checkpoints that become the regression suite | `aidlc-docs/qa-checkpoints.xlsx` |

### 6.1 The FRD naming decision

The common instructions list requirements, BRD, PRD, SRS, personas, epics, user stories and QA checkpoints. They do not list a separate FRD file, and they forbid documents beyond the listed set. The FRD is therefore delivered as the functional half of `requirements.md`, with the SRS carrying the non-functional and interface requirements that reference it. If the starter ships a dedicated `frd.md`, the same content moves there and the table above is updated; the file name follows the starter, never invention.

### 6.2 Rules for every business document

- The last line is `BMAD agent: ` followed by the agent name, exactly as the table names it.
- No angle-bracket template line remains anywhere in `aidlc-docs/`.
- Every question the paper asks is answered in the SRS, with the choice and the reason.
- The Markdown file and its Excel companion carry the same IDs and the same rows.
- Excel is generated from the Markdown by one committed script, so the two cannot drift.

## 7. Diagram plan

All diagrams are Mermaid blocks with a short text fallback beneath each, in `aidlc-docs/inception/application-design/`.

| Diagram | Type | File | What it must prove |
|---|---|---|---|
| System context and components | Flowchart | `architecture.md` | Browser console, API, background dispatcher, SQL Server, SMTP adapter, and how they talk |
| Assignment eligibility | Sequence | `architecture.md` | Token, tenant filter, document lookup, Dhaka boundary, 409 refusal, snapshot write |
| Idempotent trip start | Sequence | `architecture.md` | Key stored, replay on retry, conflict on a different body |
| Trip lifecycle | State | `architecture.md` | Planned, assigned, in progress, completed, cancelled, and the refused transitions |
| Domain model | Class | `architecture.md` | Tenant, driver, vehicle, document, trip, assignment, rule, template, letter |
| Database schema | ERD | `erd.md` | Tables, primary keys, foreign keys, unique constraints and indexes |

The ERD is the schema truth: it must match the migrations, not an aspirational model. A mismatch is a defect.

## 8. Phase plan

### Phase 0 - Starter, repository and hygiene

| Step | Work | Output |
|---|---|---|
| 0.1 | Copy the starter folder into the repository, never editing `.aidlc/aidlc-rules/` | Starter present |
| 0.2 | Create the public GitHub repository and push the starter commit | Public repo |
| 0.3 | Verify `.gitignore` covers `.env`, build output, `node_modules`, AI tool folders and caches; add only a missing required pattern | Committed `.gitignore` |
| 0.4 | Add `.env.example` with every setting and no secret | Committed example |
| 0.5 | Add `docker-compose.yml` for SQL Server, and a `Dockerfile` plus `.dockerignore` for `api/` and `web/`; the `.dockerignore` covers `.git` and `.env` | Containers build |
| 0.6 | Add root `Makefile` with `install`, `test`, `lint` and `run`, based on `Makefile.example` | `make install && make test` runs |
| 0.7 | Defer the solution skeleton: no application code before the design gate; the projects are created in step 5.1 | Code-free repository |
| 0.8 | Seed the README skeleton with Setup, Usage and Test headings | README exists |
| 0.9 | Verify no secret in history: `git log -p` search for keys, passwords, tokens | Clean history |

Exit: repository hygiene is in place and `docker compose up` starts SQL Server; `make install`, `make test` and the API health endpoint are verified in Phase 5 once the skeleton exists.

### Phase 1 - AI-DLC initialization

| Step | Work | Output |
|---|---|---|
| 1.1 | Point the assistant at `.aidlc/aidlc-rules/aws-aidlc-rules/core-workflow.md`, never edit it | Rules loaded |
| 1.2 | Start with the exact prompt: `Using AI-DLC, start the Project 3 Fleet and HR Letters project from the brief in docs/hr-question-paper-project-3.md` | Intent created |
| 1.3 | Answer every AI-DLC question in its `[Answer]:` line, never blank | Questions file complete |
| 1.4 | Keep `aidlc-docs/aidlc-state.md` and `aidlc-docs/audit.md` current from the first prompt | State tracked |
| 1.5 | Approve each stage gate explicitly, recording the approver | Gates recorded |

Exit: AI-DLC state shows initialization complete and the requirements stage open.

### Phase 2 - Requirements, BRD, PRD, FRD, SRS

| Step | Work | Output |
|---|---|---|
| 2.1 | Run the requirements stage; the analyst drafts `requirements.md` from the brief and the compiled baseline | Requirements with IDs |
| 2.2 | Draft `brd.md` with objectives, business requirements and business rules | BRD |
| 2.3 | Draft `prd.md` with features, journeys and screens | PRD |
| 2.4 | Draft `srs.md`, including the three decisions with reasons: expiry boundary, rule validation and conflict, cool-down and same-letter | SRS |
| 2.5 | Answer every open question; a blank counts as missing | No blank answers |
| 2.6 | Generate the four Excel companions | Four workbooks |
| 2.7 | Validate: IDs match between Markdown and Excel, no angle-bracket template lines, every document names its agent | Validation report |

Exit: the requirements gate is approved, with zero open findings.

### Phase 3 - Personas, epics, stories, acceptance criteria, QA checkpoints

| Step | Work | Output |
|---|---|---|
| 3.1 | Draft `personas.md` for the five actors | Personas |
| 3.2 | Draft `epics.md`; every feature maps to one epic | 8 epics |
| 3.3 | Draft `user-stories.md`; at least 18 stories, each with Given/When/Then | Stories with AC |
| 3.4 | Draft `qa-checkpoints.md`; each checkpoint names the test that enforces it | QA set |
| 3.5 | Generate the four Excel companions | Four workbooks |
| 3.6 | Trace: every brief item to requirement, feature, story and test | Trace matrix |

Exit: the story gate is approved; every acceptance criterion has a test name assigned.

### Phase 4 - Architecture, UML and ERD

| Step | Work | Output |
|---|---|---|
| 4.1 | Write `architecture.md` with the six diagrams in section 7 | Architecture |
| 4.2 | Write `erd.md` with a Mermaid `erDiagram` and the index list | ERD |
| 4.3 | Include a text fallback under every diagram | Readable without Mermaid |
| 4.4 | Check the ERD against the planned migrations, table by table | Schema parity |
| 4.5 | Record the deployment view: API container, SQL Server container, SMTP adapter, console | Deployment diagram |
| 4.6 | Approve the design gate before any feature code | Gate recorded |

Exit: architecture and ERD approved; the schema in the ERD matches the first migration.

### Phase 5 - Skeleton, database, seed, authentication

| Step | Work | Output |
|---|---|---|
| 5.1 | Clean Architecture projects: domain, application, infrastructure, API; Angular shell (the skeleton moved here from Phase 0.7 so no code exists before the design gate) | Solution builds |
| 5.2 | First migration creates tenants, users, refresh tokens, audit | Migration applies |
| 5.3 | Seed three client companies, users for every role, 80 vehicles, 110 drivers, documents on both sides of expiry, templates, two rules | Seed data |
| 5.4 | Sign-in with hashed passwords, JWT access and rotating refresh, lockout | Auth works |
| 5.5 | Role policies per route; 401 and 403 distinct | Route matrix |
| 5.6 | Tenant claim, global query filter, 404 for foreign identifiers | Isolation tests |

Exit: sign-in, user CRUD and cross-tenant 404 pass their API tests.

### Phase 6 - Fleet data and eligibility

| Step | Work | Output |
|---|---|---|
| 6.1 | Vehicle, driver and document entities with migrations and seed | Tables |
| 6.2 | Document status computed in Dhaka time | Status endpoint |
| 6.3 | Eligibility service: licence, registration, insurance, active flags | Service |
| 6.4 | Assignment endpoints with snapshot and refusal contract | Endpoints |
| 6.5 | Boundary tests on both sides of midnight Dhaka | Passing tests |

Exit: an expired document blocks assignment with `DOCUMENT_EXPIRED` and no row is written.

### Phase 7 - Mobile API and idempotency

| Step | Work | Output |
|---|---|---|
| 7.1 | `/api/mobile/v1/me/day` in one call | Endpoint |
| 7.2 | Trip start and complete with idempotency store | Endpoints |
| 7.3 | Replay of the stored response; conflict on a changed body | Behaviour |
| 7.4 | Eligibility re-check at start | Refusal path |
| 7.5 | Versioning rules and 404 for an unknown major | Contract tests |

Exit: ten retries produce one trip and ten identical responses.

### Phase 8 - Rules, templates, letters, dry run, outbox

| Step | Work | Output |
|---|---|---|
| 8.1 | Template entity, whitelist renderer, approval | Templates |
| 8.2 | Rule draft, validate-all-errors, publish, version, disable | Rule lifecycle |
| 8.3 | Conflict key and publish-time refusal | Conflict tests |
| 8.4 | Exact fire date evaluation, catch-up once, cool-down suppression | Engine |
| 8.5 | Letter record, rendered body, immutability | Letters |
| 8.6 | Outbox in the same transaction, retry with backoff, dead-letter, resend | Delivery |
| 8.7 | Dry run over the same engine, zero writes | Dry run |

Exit: a rule publishes, a duplicate is refused, a dry run writes nothing, and a failed send reaches dead-letter visibly.

### Phase 9 - Angular console

| Step | Work | Output |
|---|---|---|
| 9.1 | Sign-in, token interceptor, route guard, role menu | Shell |
| 9.2 | User list, create, edit, deactivate | User CRUD |
| 9.3 | Vehicles, drivers, documents list and detail, create and edit | Fleet screens |
| 9.4 | Dispatch form with the refusal shown inline | Assignment screen |
| 9.5 | Rule list, editor, validation output, publish | Rule screens |
| 9.6 | Dry-run form and readable result | Dry-run screen |
| 9.7 | Letter list, detail, attempts, resend | Letter screens |
| 9.8 | Keyboard reachability, labels, phone layout, one visual style | Accessibility pass |

Exit: the ten screens work against the API and hold no business rule.

### Phase 10 - Tests, coverage, linters

| Step | Work | Output |
|---|---|---|
| 10.1 | Unit tests for every business rule, away from database and network | Unit suite |
| 10.2 | API tests for every endpoint: good input, bad input, 401, 403, 404 | API suite |
| 10.3 | Playwright flows: sign-in, user CRUD, refusal, dry run | E2E suite |
| 10.4 | Name every test after its case, matching the story criteria | Named tests |
| 10.5 | Coverage report per part; API at least 80 percent, console at least 65 percent | Coverage |
| 10.6 | `dotnet format --verify-no-changes`, Angular lint, Prettier check | Clean lint |
| 10.7 | `make test` runs everything from a clean clone | One command |

Exit: all tests pass, coverage floors met, zero lint findings.

### Phase 11 - OpenAPI, README, SUBMISSION

| Step | Work | Output |
|---|---|---|
| 11.1 | Export OpenAPI to `docs/api/openapi.yaml`, matching every endpoint | Contract |
| 11.2 | Write README with Setup, Usage and Test, at least 150 words, exact commands | README |
| 11.3 | Fill `SUBMISSION.md`: name, repo, project, track, parts, path, optional ref and commands | SUBMISSION |
| 11.4 | Verify the YAML indentation and the permitted stack names | Valid block |
| 11.5 | Confirm `.env.example` is committed and `.env` is not | Secret check |

Exit: a reviewer can clone, start and test by following the README only.

### Phase 12 - Cleanup and final audit

| Step | Work | Output |
|---|---|---|
| 12.1 | Remove working documents from `docs/`, keeping `docs/api/openapi.yaml` | No extra documents |
| 12.2 | Verify no AI tool folder, skill or setting is tracked | Clean tree |
| 12.3 | Scan the whole history for secrets | Clean history |
| 12.4 | Confirm every `aidlc-docs/` document has its agent line and no template line | Doc audit |
| 12.5 | Confirm the ERD, migrations and schema agree | Schema audit |
| 12.6 | Run the full suite and the linters one last time | Green |
| 12.7 | Tag the submission commit, for example `submission-v1` | Tag |

Exit: the final audit checklist in section 16 is complete.

### Phase 13 - Hand-in

Push before the deadline, set the repository public, send the link to the trainer, and stop. Only the last commit before the deadline is read, so nothing is pushed afterwards.

## 9. Build order inside the API

1. Tenants, users, refresh tokens, audit.
2. Vehicles, drivers, documents.
3. Eligibility service and assignment.
4. Mobile day, trip start, trip completion, idempotency.
5. Templates, renderer, rule drafts, validation, publish, conflict.
6. Evaluation, cool-down, letter records.
7. Outbox dispatcher, retry, dead-letter, resend.
8. Dry run.
9. Angular screens in the same order as the API slices.

Each step ends with its tests and a typed commit. No step starts before the previous one is demonstrable in Swagger.

## 10. Test plan

| Level | Folder | Scope | Tool |
|---|---|---|---|
| Unit | `tests/unit` | Eligibility arithmetic, Dhaka boundaries, cool-down, conflict key, renderer, validation | xUnit |
| API | `tests/api` | Every endpoint with good and bad input, status and body | `WebApplicationFactory` |
| UI | `e2e` | Sign-in, user CRUD, assignment refusal, dry run | Playwright |

Naming: `Method_WhenCondition_ExpectOutcome`, so the test list reads as the requirement list.

Mandatory named cases:

```text
Eligibility_WhenDocumentExpiresTodayDhaka_IsValid
Eligibility_WhenDocumentExpiredAtMidnightDhaka_IsBlocked
Eligibility_WhenExpiryMissing_IsBlockedAsInvalid
Assignment_WhenPlannedStartAfterExpiry_IsRefused
TripStart_WhenSameKeyRepeated_ReturnsOriginalResponse
TripStart_WhenSameKeyDifferentBody_ReturnsConflict
VehicleRead_WhenOtherTenant_ReturnsNotFound
RulePublish_WhenConflictKeyExists_ReturnsConflict
RuleEvaluation_WhenFireDateReached_SendsOneLetter
RuleEvaluation_WhenJobMissesFireDate_SendsOnceOnNextRun
RuleEvaluation_WhenLetterInsideCoolDown_IsSuppressed
RuleEvaluation_WhenSubjectReferenceChanges_SendsNewLetterInsideCoolDown
TemplateRender_WhenPlaceholderUnknown_FailsWithoutLetter
TemplateRender_WhenScriptContent_IsEncodedNotExecuted
Outbox_WhenDeliveryFails_RetriesThenDeadLetters
Eligibility_WhenServerInUtc_EvaluatesInDhaka
```

The root `Makefile` exposes `install`, `test`, `lint` and `run`. `make test` is the one command the checker uses, and it must run unit, API and UI tests and write coverage.

## 11. Git plan

| Rule | Implementation |
|---|---|
| Typed commits | Every message starts with `feat`, `fix`, `refactor`, `docs`, `test` or `chore` |
| Small steps | One behaviour per commit, tests in the same commit |
| Author | The learner's own git identity; no AI co-author trailer |
| Branches | Short feature branch per phase slice, merged to `main`; final tag `submission-v1` |
| Secrets | `.env` ignored, `.env.example` committed, history scanned before hand-in |
| AI folders | Never tracked; verified with `git check-ignore` |
| Starter `.gitignore` | Kept; only a missing required pattern is added |

Suggested commit sequence:

```text
chore: import starter and add docker compose for sql server
feat: add tenant-aware authentication and user administration
feat: add fleet data and document expiry status
feat: block assignment when a document is expired in dhaka time
feat: add versioned mobile api with idempotent trip start
feat: add rule authoring, validation and conflict detection
feat: add bilingual templates and safe rendering
feat: add letter evaluation with cool-down and outbox delivery
feat: add dry run with no side effects
feat: add angular console for users, fleet, rules and letters
test: cover every business rule and boundary
docs: add architecture, erd and submission documents
chore: remove working documents and finalise submission
```

## 12. Submission artifacts

| Artifact | Requirement |
|---|---|
| `README.md` | At least 150 words, headings Setup, Usage and Test, exact commands |
| `SUBMISSION.md` | YAML block with name, repo, project, track, parts and path; no template line left |
| `docs/api/openapi.yaml` | Every endpoint, within four folders of the root |
| `_bmad/` | Committed |
| `aidlc-docs/` | Nine Markdown documents and at least seven Excel companions |
| `docker-compose.yml`, Dockerfiles | Build and start with one command |
| `.env.example` | Every setting, no secret |

## 13. Compliance matrix - assessment SRT

| # | Rule | Where satisfied | Proof |
|---|---|---|---|
| 1 | Repo public until results | Phase 0 and 13 | Repository visibility |
| 2 | Plan before code | Phases 1 to 4 precede Phase 5 | Git history order |
| 3 | Requirements, design and stories in `aidlc-docs/` | Section 6 | File listing |
| 4 | Answer every question in `aidlc-docs/` | Phase 1.3 and 2.5 | No blank `[Answer]:` |
| 5 | A blank answer counts as missing | Phase 2.5 | Review checklist |
| 6 | Name the BMAD agent in each business document | Section 6.2 | Agent line per file |
| 7 | Draw the architecture | Section 7 | `architecture.md` |
| 8 | Architecture under `inception/application-design/` | Section 7 | Path |
| 9 | Draw the database ERD | Section 7 | `erd.md` |
| 10 | ERD in the same folder | Section 7 | Path |
| 11 | Every rule and edge case has a named test | Section 10 | Test list |
| 12 | Linters report nothing | Phase 10.6 | CI output |
| 13 | README covers setup, run and test | Phase 11.2 | README |
| 14 | Commit messages start with a type | Section 11 | `git log` |
| 15 | Keep the starter `.gitignore` | Phase 0.3 | File present |
| 16 | Gitignore covers secrets and AI folders | Phase 0.3 | `git check-ignore` |
| 17 | `.dockerignore` beside each Dockerfile | Phase 0.5 | Two files |
| 18 | Never commit a password, key or token | Phase 0.9 and 12.3 | History scan |
| 19 | Do not copy another learner's repo or documents | Fresh build | No imported repository |
| 20 | Only the last commit before the deadline is read | Phase 13 | Push before deadline |
| 21 | No AI tool as co-author | Section 11 | `git log` trailers |
| 22 | Never commit an AI tool folder, skill or setting | Phase 12.2 | `git ls-files` |
| 23 | Choose where the brief is open and record the reason in the SRS | Phase 2.4 | SRS decisions |
| 24 | Short on time, cut scope | Section 15 | Pass line defined |

## 14. Compliance matrix - common instructions

| Section | Rule | Where satisfied |
|---|---|---|
| Before you start | Read the paper, build one project only | Scope fixed to project-3 |
| Before you start | Public repo from the starter | Phase 0.1 and 0.2 |
| Before you start | Pick a permitted stack | `dotnet`, `angular`, `playwright` |
| Before you start | Start with AI-DLC before any document or code | Phase 1 |
| Before you start | Point at the rules file, never edit it | Phase 1.1 |
| Before you start | Answer every `[Answer]`, keep state and audit current | Phase 1.3 and 1.4 |
| Plan | Document order: requirements, BRD, PRD, SRS, personas, epics, stories with AC, QA | Phases 2 and 3 |
| Plan | Markdown and Excel in `aidlc-docs/`, starter names kept | Section 6 |
| Plan | Commit `_bmad/`, name the agent, leave no template line | Section 6.2 |
| Plan | Architecture and ERD in `inception/application-design/` | Section 7 |
| Plan | Where the paper says decide, write choice and reason in the SRS | Phase 2.4 |
| Build | REST API and committed OpenAPI, named openapi, within four folders | Phase 11.1 |
| Build | Database choice and why in the SRS | Phase 2.4 |
| Build | Migrations and seed data so the app can be tried at once | Phase 5.2 and 5.3 |
| Build | One command to start | Phase 0.5 and 0.6 |
| Build | `.env.example` committed, no secret ever | Phase 0.4 and 0.9 |
| Build | Hashed passwords, role limits, server-side route checks | Phase 5.4 and 5.5 |
| Build | 422 naming fields, 401, 403, 404, 409, no stack trace | Phase 5 and 6 |
| Build | Paged lists with sort and filter | Phase 6.1 and 8.2 |
| Build | UTC storage, Dhaka display | Phase 6.2 |
| Build | Logs never hold passwords, tokens or personal data | Phase 5.1 |
| Build | Starter `.gitignore`, `.dockerignore` beside each Dockerfile | Phase 0.3 and 0.5 |
| Every HR project | Friday and Saturday weekend | Working-day helper in Phase 6 |
| Every HR project | Dhaka time for dates and deadlines | Phases 6 and 8 |
| Every HR project | Own records, manager team, otherwise 404 | Phase 5.6 |
| Every HR project | Bangla and English names, letters, search | Phases 5.3, 8.1 and 9 |
| Test | Every acceptance criterion and edge case has a name-matched test | Section 10 |
| Test | Unit tests away from database and network | Phase 10.1 |
| Test | API tests with good and bad input | Phase 10.2 |
| Test | UI tests in their own folder, listed in SUBMISSION, config starts the app | Phase 10.3 and 11.3 |
| Test | `make install` and `make test` on a fresh clone | Phase 0.6 |
| Test | QA checkpoints become the regression suite | Phase 3.4 and 10.7 |
| Test | Test folders, config, fixtures committed | Section 4.2 |
| Test | Coverage report per part, all tests pass, linter clean | Phase 10.5 and 10.6 |
| Code and Git | Read every line, no AI co-author | Section 11 |
| Code and Git | Small typed commits | Section 11 |
| Code and Git | Plain code, complexity 15 or less, duplication under 5 percent | Phase 10.6 review |
| Code and Git | Never disable a linter rule | Phase 10.6 |
| Code and Git | Never commit AI folders, never copy another learner | Phase 12.2 |
| Code and Git | Screens with real labels, one style, phone and keyboard usable | Phase 9.8 |
| Code and Git | No known high or critical vulnerabilities, lock file committed | Phase 10.6 |
| Code and Git | No documents beyond the listed set | Phase 12.1 |
| Hand in | README at least 150 words with Setup, Usage, Test | Phase 11.2 |
| Hand in | SUBMISSION.md filled, every field, no template line | Phase 11.3 |
| Hand in | Checklist ticked, link sent, last commit before deadline | Phase 12 and 13 |

## 15. Risks and the cut line

| Risk | Impact | Mitigation |
|---|---|---|
| Starter arrives late | Blocks everything | Draft all documents now; copy into the starter in one pass |
| Scope creep in the console | Eats graded time | Ten screens fixed by `D-12`; no board |
| Cool-down or trigger ambiguity | Wrong letters, failed tests | Locked by `D-13` and `D-14`; tests written first |
| Tenant leak through a raw query | Fails item 03 | Global filter plus per-route 404 tests |
| Idempotency implemented as a unique index only | Retry returns 500 or a different body | Store key, hash and response |
| Docker unavailable on the machine | One-command start fails | Compose is the requirement; verify early in Phase 0 |
| Time pressure | Incomplete submission | Pass line: items 01 to 06 plus sign-in and user CRUD; cut console breadth, never the graded API |

**Pass line:** phases 0 to 8 deliver all six graded behaviours. Phase 9 is required by the user's console scope, phase 10 is required by the assessment, and phase 11 is required for hand-in. If time collapses, cut screen count before cutting tests.

## 16. Definition of done

- [ ] All six graded behaviours demonstrable in Swagger with seed data.
- [ ] Every business rule and edge case has a named test, and all tests pass.
- [ ] Unit, API and UI suites run with `make test` on a fresh clone, with coverage.
- [ ] `dotnet format --verify-no-changes` and Angular lint and format checks are clean.
- [ ] Architecture and ERD approved and matching the migrations.
- [ ] Nine `aidlc-docs/` documents and seven Excel companions, each with an agent line and no template line.
- [ ] Every question the paper asks is answered in the SRS with a reason.
- [ ] README has Setup, Usage and Test, at least 150 words.
- [ ] `SUBMISSION.md` is filled and valid.
- [ ] No secret in history; no AI folder tracked; no extra working document in the submission.
- [ ] Repository public, tag `submission-v1` pushed, link sent before the deadline.

## 17. Immediate next actions

1. Provide the starter folder and confirm it contains `.aidlc/aidlc-rules/aws-aidlc-rules/core-workflow.md`, the `aidlc-docs/` set, `.gitignore`, `Makefile.example` and `SUBMISSION.md`.
2. Create the public GitHub repository from the starter and push the first commit.
3. Run Phase 1: start AI-DLC with the exact prompt and answer the initialization questions.
4. Begin Phase 2 document drafting in parallel, using the working baseline in `docs/`.
5. Hold the design gate until the architecture and ERD are approved; no feature code before that.

BMAD agent: Mary
