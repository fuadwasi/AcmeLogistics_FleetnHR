# Full Execution Pipeline - AI-DLC + BMAD + SQL Server (Project 3)

> **Status:** Working guide - 2026-12-11 - **Branch:** `main`
> **IMPORTANT:** This is an internal runbook. It is not a submission document. Remove it before hand-in (Phase 11).
> Companion to `docs/project-3-action-plan.md` and `docs/project-3-requirements.md`.

## 1. Purpose

This is the end-to-end runbook for turning `Acme_Logistics` into the Project 3 submission:

- AI-DLC runs the lifecycle and the approval gates.
- BMAD agents write the business documents inside the requirement and story stages.
- The API, console and tests are built in this repository.
- SQL Server 2022 is the database.
- The submission is tagged and pushed before the deadline.

The brief is the contract. Every phase below exists to satisfy either a graded behaviour or the assessment rules, and nothing else.

## 2. Locked Defaults

| Decision | Default |
|---|---|
| Branch | `main`, with short feature branches merged immediately; tag `submission-v1` at hand-in |
| Database | SQL Server 2022 through Docker Compose; no Postgres, no InMemory for integration tests |
| Stack | ASP.NET Core on .NET 10, Angular standalone, Playwright |
| Parts | `api` (dotnet), `web` (angular), `e2e` (playwright) |
| AI-DLC | Rules from the starter at `.aidlc/aidlc-rules/aws-aidlc-rules/core-workflow.md`, never edited |
| Scope | The six graded behaviours, plus Angular sign-in, user CRUD and the ten console screens |
| Commit | `_bmad/`, `aidlc-docs/`, `.aidlc/aidlc-rules/`, `api/`, `web/`, `tests/`, `e2e/`, compose, Dockerfiles, `docs/api/openapi.yaml`, README, SUBMISSION, Makefile, `.env.example` |
| Ignore | `.env`, `.agents/`, `.opencode/`, `skills-lock.json`, `_bmad-output/`, `aidlc/` runtime, build output, `node_modules/`, AI caches |
| Extra docs | `docs/` working files do not ship; archive them outside. Keep `docs/api/openapi.yaml` |

If any row changes, update this table before running a later phase.

### 2.1 AI-DLC conformance map

The AWS AI-DLC core workflow (version 1.0.0, `.aidlc/aidlc-rules/aws-aidlc-rules/core-workflow.md`) defines the stages below. This pipeline executes each stage at the section shown; the verification report in `docs/project-3-pipeline-aidlc-verification.md` records the evidence and the corrections made after the original draft.

| AI-DLC stage | Executed in | Artifact | Gate |
|---|---|---|---|
| Workspace Detection (always) | 3 and 5.2 | `aidlc-docs/aidlc-state.md` | None; informational |
| Reverse Engineering (brownfield only) | Not run: workspace is greenfield and code-free at start | n/a | n/a |
| Requirements Analysis (always) | 6 and 7.1 to 7.4 | `inception/requirements/requirement-verification-questions.md`, `requirements.md` | Answers complete, then explicit approval |
| User Stories (conditional, required here) | 6 and 7.5 to 7.7 | `inception/plans/user-stories-assessment.md`, `story-generation-plan.md`, `personas.md`, `user-stories.md` | Plan approved, then stories approved |
| Workflow Planning (always) | 8.4 | `inception/plans/execution-plan.md` | Explicit approval |
| Application Design (conditional, required here) | 9 | `inception/application-design/architecture.md`, `erd.md` | Explicit approval |
| Units Generation (conditional, required here) | 9.2 | `inception/plans/unit-plan.md` | Explicit approval |
| Functional Design / NFR Requirements / NFR Design / Infrastructure Design (per unit, conditional) | 10 and 11 | `construction/{unit}/` summaries | Per-unit approval |
| Code Generation (always, per unit) | 9.3 and 10 | `construction/plans/{unit}-code-generation-plan.md` | Plan approved before code |
| Build and Test (always) | 12 | `construction/build-and-test/` | Explicit approval |
| Operations (placeholder) | 14 to 16 | Deployment notes | n/a |

The pipeline keeps the module's checker-facing file names (`inception/requirements/` for personas, stories and QA checkpoints) instead of the AI-DLC default `inception/user-stories/`. The content is the same; the deviation is recorded here so the stage is still executed and audited.

## 3. Phase 0 - Pre-flight

### 3.1 Verify the tools

```powershell
dotnet --version
node --version
npm --version
docker --version
python --version
```

Expected: .NET 10 SDK, Node 20 or newer, npm 10 or newer, Docker Desktop or equivalent, Python 3.10 or newer.

### 3.2 Verify the starter is in place

```powershell
Test-Path ".aidlc\aidlc-rules\aws-aidlc-rules\core-workflow.md"
Test-Path "aidlc-docs"
Test-Path ".gitignore"
Test-Path "Makefile.example"
Test-Path "SUBMISSION.md"
```

All five must return `True`. If any is `False`, stop and import the starter folder before continuing. The checker reads the starter's file names and folders.

### 3.3 Confirm the repository is public

```powershell
Invoke-RestMethod "https://api.github.com/repos/fuadwasi/Acme_Logistics" | Select-Object private
```

`private` must be `False`. If the repository does not exist yet, create it from the starter and push the first commit before Phase 1.

### 3.4 Confirm no secret is present

```powershell
Select-String -Path .\**\*.json,.\**\*.yml,.\**\*.yaml,.\**\*.cs -Pattern "Password=|SA_PASSWORD|ApiKey|Secret" -ErrorAction SilentlyContinue
```

Every hit must move to `.env.example` with a non-secret placeholder and `.env` must be ignored.

## 4. Phase 1 - Git and Build Hygiene

### 4.1 Verify the starter `.gitignore`

```powershell
git check-ignore -v .env .agents .opencode skills-lock.json _bmad-output
```

Every path must be ignored. If a required pattern is missing, add only that pattern; never rewrite the file and never exclude `_bmad/`, which the paper requires in git.

### 4.2 Add `.env.example`

```dotenv
ASPNETCORE_ENVIRONMENT=Development
MSSQL_SA_PASSWORD=ChangeMe_StrongPassword_123!
ConnectionStrings__Default=Server=localhost,1433;Database=AcmeLogistics;User Id=sa;Password=ChangeMe_StrongPassword_123!;TrustServerCertificate=True;Encrypt=False
JWT__SigningKey=ChangeMe_UseA32ByteMinimumKey_123456
JWT__Issuer=acme-logistics
JWT__Audience=acme-logistics-web
SMTP__Host=localhost
SMTP__Port=1025
SMTP__From=no-reply@acme-logistics.local
IDEMPOTENCY__RETENTION_HOURS=24
OUTBOX__MAX_ATTEMPTS=5
```

`.env` is never committed. The values above are examples, not secrets.

### 4.3 Add SQL Server to Compose

```yaml
services:
  mssql:
    image: mcr.microsoft.com/mssql/server:2022-latest
    container_name: acme-mssql
    environment:
      ACCEPT_EULA: "Y"
      MSSQL_SA_PASSWORD: ${MSSQL_SA_PASSWORD}
      MSSQL_PID: Developer
    ports:
      - "1433:1433"
    volumes:
      - acme_mssql:/var/opt/mssql
    healthcheck:
      test: ["CMD-SHELL", "/opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P \"$$MSSQL_SA_PASSWORD\" -C -Q \"SELECT 1\" || exit 1"]
      interval: 10s
      timeout: 5s
      retries: 10

volumes:
  acme_mssql:
```

### 4.4 Add Dockerfiles and `.dockerignore`

`api/Dockerfile`, `web/Dockerfile`, each with a `.dockerignore` beside it that covers at least:

```text
.git
.env
**/bin
**/obj
**/node_modules
**/TestResults
```

### 4.5 Defer the solution skeleton

Do not create the API, test or Angular projects yet. The AWS AI-DLC Workspace Detection stage scans `.cs`, `.ts`, `package.json` and project files and classifies a workspace with code as brownfield; it would then require Reverse Engineering before Requirements Analysis. More importantly, the assessment grades "write the plan before the code".

The skeleton is created in 9.3, after the Application Design and Units Generation gates, by this command set:

```powershell
dotnet new sln -n Acme
dotnet new webapi -n Acme.Api -o api
dotnet new xunit -n Acme.UnitTests -o tests/unit
dotnet new xunit -n Acme.ApiTests -o tests/api
dotnet sln add api/Acme.Api.csproj tests/unit/Acme.UnitTests.csproj tests/api/Acme.ApiTests.csproj
npx --yes @angular/cli@latest new web --routing --style=scss --skip-git --package-manager=npm
```

Until then the repository stays code-free and `aidlc-state.md` declares it greenfield.

### 4.6 Add the root Makefile

```makefile
install:
	dotnet restore
	cd web && npm ci

run:
	docker compose up -d mssql
	dotnet run --project api

test:
	dotnet test
	cd web && npm run test -- --watch=false --browsers=ChromeHeadless
	cd e2e && npx playwright test

lint:
	dotnet format --verify-no-changes
	cd web && npm run lint
	npx prettier --check .
```

The checker runs `make install` and `make test` when a Makefile test target exists.

### 4.7 First commit

```powershell
git add .gitignore .env.example docker-compose.yml api/Dockerfile api/.dockerignore web/Dockerfile web/.dockerignore web/nginx.conf Makefile Makefile.example README.md SUBMISSION.md .aidlc/aidlc-rules
git commit -m "chore: import AI-DLC rules and add repository hygiene"
```

Exit: SQL Server starts with `docker compose up -d mssql` where Docker is installed, `git check-ignore` passes for every secret and AI path, and the repository contains no application code. `make install`, `make test` and the API health endpoint are verified in Phase 5.1 once the skeleton exists.

## 5. Phase 2 - AI-DLC Scaffolding

### 5.1 Confirm the rules path

```powershell
Test-Path ".aidlc\aidlc-rules\aws-aidlc-rules\core-workflow.md"
git ls-files ".aidlc/aidlc-rules"
```

The rules are read, never edited. If the starter tracks them, leave them tracked; if the starter ignores them, follow the starter.

### 5.2 Create the checker-facing tree

```powershell
$dirs = @(
  "aidlc-docs\inception\requirements",
  "aidlc-docs\inception\application-design"
)
$dirs | ForEach-Object { New-Item -ItemType Directory -Force -Path $_ | Out-Null }

$files = @(
  "aidlc-docs\aidlc-state.md",
  "aidlc-docs\audit.md",
  "aidlc-docs\inception\requirements\requirements.md",
  "aidlc-docs\inception\requirements\brd.md",
  "aidlc-docs\inception\requirements\prd.md",
  "aidlc-docs\inception\requirements\srs.md",
  "aidlc-docs\inception\requirements\personas.md",
  "aidlc-docs\inception\requirements\epics.md",
  "aidlc-docs\inception\requirements\user-stories.md",
  "aidlc-docs\inception\requirements\qa-checkpoints.md",
  "aidlc-docs\inception\application-design\architecture.md",
  "aidlc-docs\inception\application-design\erd.md"
)
$files | ForEach-Object {
  if (-not (Test-Path $_)) {
    Set-Content -Path $_ -Value "# $([System.IO.Path]::GetFileNameWithoutExtension($_))`n`nStatus: Draft" -Encoding UTF8
  }
}
```

Do not leave any angle-bracket template line in these files. Use `Status: Draft` until BMAD fills them.

### 5.3 Seed state and audit

`aidlc-docs/aidlc-state.md` follows the AI-DLC state template, not a free-form table:

```markdown
# AI-DLC State Tracking

## Project Information
- **Project**: Project 3 - Acme Logistics Fleet and HR Letters
- **Project Type**: Greenfield
- **Start Date**: 2026-12-11T12:06:35Z
- **Current Stage**: INCEPTION - Workspace Detection (not started)

## Workspace State
- **Existing Code**: No
- **Reverse Engineering Needed**: No
- **Workspace Root**: C:\00_WorkingDir\LnD\Acme_Logistics

## Code Location Rules
- **Application Code**: Workspace root, never inside `aidlc-docs/`
- **Documentation**: `aidlc-docs/` only

## Stage Progress
### INCEPTION PHASE
- [ ] Workspace Detection
- [ ] Reverse Engineering (if applicable)
- [ ] Requirements Analysis
- [ ] User Stories (if applicable)
- [ ] Workflow Planning
- [ ] Application Design (if applicable)
- [ ] Units Generation (if applicable)

### CONSTRUCTION PHASE
- [ ] Functional Design (per unit)
- [ ] NFR Requirements (per unit)
- [ ] NFR Design (per unit)
- [ ] Infrastructure Design (per unit)
- [ ] Code Generation (per unit)
- [ ] Build and Test

### OPERATIONS PHASE
- [ ] Operations (placeholder)
```

`aidlc-docs/audit.md` uses the AI-DLC heading format, is append-only, and records the complete raw input. Do not replace the file wholesale; append a new block per event:

```markdown
# AI-DLC Audit

## Phase 0/1/2 - Repository preparation

**Timestamp**: 2026-12-11T12:06:35Z

**User Input**: "check the action plan ... complete the part before 6. Phase 3 - Start AI-DLC"

**AI Response**: "Verified both planning documents against the AWS AI-DLC core workflow, corrected the sequencing and missing-stage gaps, imported the AI-DLC rules unedited, and completed the pre-flight, hygiene and scaffold work."

**Context**: "Pre-AI-DLC preparation. No AI-DLC stage document content produced."

---
```

Commit:

```powershell
git add aidlc-docs .aidlc
git commit -m "docs: add aidlc-docs scaffold and state"
```

## 6. Phase 3 - Start AI-DLC

Open a fresh session in the repository and point the assistant at the rules file. Then start with exactly this prompt:

```text
Using AI-DLC, start the Project 3 Fleet and HR Letters project from the brief in
docs/hr-question-paper-project-3.md for Acme Logistics.

Context: greenfield. The repository has the starter, the AI-DLC scaffold and no
feature code; the solution skeleton is created only after the design gate. Treat
the six brief behaviours as the graded contract: an expired licence, registration
or insurance blocks assignment and trip start in Dhaka time; a versioned mobile
API whose retry never doubles a trip; no data crossing client companies; HR rules
stored as data that send one letter per cool-down in the driver's language and
retry on mail failure; a dry run that sends nothing; and templates that are text
and never execute.

Run initialization, requirements, stories and design before any feature code.
Produce the submission documents under aidlc-docs/ exactly as the HR module
instructions require, each carrying its BMAD agent line.

Hard constraints:
- Friday and Saturday are the weekend; dates and deadlines are Dhaka time.
- A user sees only their own records; others return 404.
- Bangla and English for names, letters and search.
- Documents: requirements, BRD, PRD, SRS, personas, epics, stories with
  Given/When/Then acceptance criteria, and QA checkpoints, in .md and .xlsx.
- Architecture and ERD as Mermaid in inception/application-design/.
- REST API with committed OpenAPI, SQL Server migrations and seed data,
  one-command start, hashed passwords, server-side roles, 422/401/403/404/409,
  paging, UTC storage and Dhaka display.
- Tests: every acceptance criterion and edge case, unit, API good and bad,
  Playwright UI, coverage, and make test.
```

Rules for the whole run:

- Answer every `[Answer]:` line in the questions file. A blank answer counts as missing.
- Keep `aidlc-docs/aidlc-state.md` and `aidlc-docs/audit.md` current from the first prompt.
- Approve each stage explicitly and record the approver.
- Do not write feature code before the design gate is approved.
- Display the AI-DLC welcome message once, then run Workspace Detection before the first question. The workspace must be code-free at this point so it is classified greenfield.
- Create the stage question files the rules name: `aidlc-docs/inception/requirements/requirement-verification-questions.md` and the story-plan questions under `aidlc-docs/inception/plans/`. Do not ask questions only in chat.
- Present every extension opt-in prompt from the imported rules in the requirements question file, and record the answers under `## Extension Configuration` in `aidlc-docs/aidlc-state.md`.
- Write `aidlc-docs/inception/plans/execution-plan.md` at the Workflow Planning stage (section 8.4) and get it approved before Application Design.
- Keep every document inside `aidlc-docs/`; application code stays at the repository root.

Section 6 assumes sections 3 to 5 have completed: the rules are imported, the environment is checked, no application code exists, and the scaffold state file declares the workspace greenfield.

## 7. Phase 4 - BMAD Documents

Run one agent per fresh chat, in this order. Every document ends with its agent line. No angle-bracket template line remains.

### 7.1 Requirements

```text
@bmad-agent-analyst Write aidlc-docs/inception/requirements/requirements.md
for the Acme Logistics Project 3 fleet and HR letters system. Cover the six
graded behaviours plus sign-in, user administration and the console. Give every
requirement a stable ID, a testable statement and a verification. Answer the
brief's three open questions or point to the SRS decision that does.
No angle-bracket placeholders. End with "BMAD agent: Mary".
```

### 7.2 BRD

```text
@bmad-agent-analyst Write aidlc-docs/inception/requirements/brd.md.
Include the Acme context, the police incident, scope in and out, stakeholders,
measurable objectives, business requirements and business rules. Every business
requirement has an owner, a source and a verification.
No angle-bracket placeholders. End with "BMAD agent: Mary".
```

### 7.3 PRD

```text
@bmad-agent-pm Write aidlc-docs/inception/requirements/prd.md.
Include product vision, roles, features, journeys, the ten console screens,
release phases and success measures. Tie each feature to requirement IDs.
No angle-bracket placeholders. End with "BMAD agent: John".
```

### 7.4 SRS

```text
@bmad-agent-pm Write aidlc-docs/inception/requirements/srs.md.
Include interfaces, data requirements, non-functional requirements with
measurable targets, security and privacy, verification methods, and the stack
decision (ASP.NET Core, Angular, SQL Server). Justify SQL Server. Record the
three decisions with choice and reason: what "expires today" means; how a rule
is written, validated and kept from clashing; cool-down length and what counts
as the same letter.
No angle-bracket placeholders. End with "BMAD agent: John".
```

### 7.5 Personas

```text
@bmad-agent-ux-designer Write aidlc-docs/inception/requirements/personas.md.
Cover the fleet manager, the HR officer, the driver, the company administrator
and the platform administrator. Include goals, pains and key journeys.
No angle-bracket placeholders. End with "BMAD agent: Sally".
```

### 7.6 Epics

```text
@bmad-agent-po Write aidlc-docs/inception/requirements/epics.md.
Create eight epics: identity and users, tenancy and audit, fleet data, document
eligibility, assignment gate, mobile trips, rules and letters, dry run and
reporting. Map each epic to features and requirement IDs.
No angle-bracket placeholders. End with "BMAD agent: Sofia".
```

### 7.7 User stories

```text
@bmad-agent-po Write aidlc-docs/inception/requirements/user-stories.md.
At least eighteen vertical stories. Each has actor, action, value and at least
three Given/When/Then acceptance criteria covering the happy path and one
refusal. Every graded behaviour has at least one story.
No angle-bracket placeholders. End with "BMAD agent: Sofia".
```

### 7.8 QA checkpoints

```text
@bmad-agent-po Write aidlc-docs/inception/requirements/qa-checkpoints.md.
Turn the acceptance criteria into regression checkpoints, including Fri/Sat
weekend, Dhaka time, own-record 404, Bangla and English, 422/401/403/404/409,
expiry boundaries, idempotent retry, cool-down, conflict and dry run.
No angle-bracket placeholders. End with "BMAD agent: Sofia".
```

### 7.9 Validate the document set

```powershell
$docs = Get-ChildItem aidlc-docs -Recurse -Filter *.md
$docs | ForEach-Object { "$($_.Name): $((Select-String -Path $_.FullName -Pattern 'BMAD agent:').Line)" }
(Select-String -Path $docs.FullName -Pattern '<[A-Za-z][^>]*>').Count
```

The first command must print an agent line for every document. The second must print `0`. An empty answer in the questions file also counts as missing.

## 8. Phase 5 - Excel Outputs

### 8.1 Install the dependency

```powershell
python -m pip install openpyxl
```

### 8.2 Add the converter

`scripts/md_to_xlsx.py`:

```python
"""Convert markdown tables into one Excel workbook per document.

Each table becomes its own worksheet named after the nearest heading.
Usage: python scripts/md_to_xlsx.py input.md output.xlsx
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

INVALID_SHEET = re.compile(r"[\[\]:*?/\\]")


def clean_name(text: str, fallback: str) -> str:
    text = re.sub(r"[`#]", "", text).strip()
    text = INVALID_SHEET.sub(" ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return (text or fallback)[:31]


def unique_name(base: str, used: set[str]) -> str:
    name = base[:31]
    if name not in used:
        used.add(name)
        return name
    for n in range(2, 100):
        suffix = f" {n}"
        candidate = (base[: 31 - len(suffix)] + suffix).strip()
        if candidate not in used:
            used.add(candidate)
            return candidate
    raise RuntimeError("Too many duplicate sheet names")


def split_row(line: str) -> list[str]:
    cells = line.strip().strip("|").split("|")
    return [c.strip() for c in cells]


def is_separator(cells: list[str]) -> bool:
    return bool(cells) and all(re.fullmatch(r":?-{2,}:?", c) for c in cells)


def collect_tables(lines: list[str]) -> list[tuple[str, list[list[str]]]]:
    tables: list[tuple[str, list[list[str]]]] = []
    heading = "Table"
    in_fence = False
    current: list[list[str]] = []

    def flush() -> None:
        nonlocal current
        if len(current) >= 2:
            header = current[0]
            rows = current[1:]
            if header and not is_separator(header):
                tables.append((heading, [header] + rows))
        current = []

    for raw in lines:
        line = raw.rstrip("\n")
        if line.lstrip().startswith("```"):
            flush()
            in_fence = not in_fence
            continue
        if in_fence:
            continue
        if line.startswith("#"):
            flush()
            heading = line.lstrip("#").strip()
            continue
        if line.strip().startswith("|") and line.strip().endswith("|"):
            cells = split_row(line)
            if is_separator(cells):
                continue
            current.append(cells)
            continue
        flush()
    flush()
    return tables


def convert(md_path: Path, xlsx_path: Path) -> tuple[int, int]:
    text = md_path.read_text(encoding="utf-8")
    tables = collect_tables(text.splitlines())
    wb = Workbook()
    wb.remove(wb.active)
    used: set[str] = set()
    header_fill = PatternFill("solid", fgColor="14532D")
    header_font = Font(color="FFFFFF", bold=True)

    for index, (heading, rows) in enumerate(tables, start=1):
        name = unique_name(clean_name(heading, f"Table {index}"), used)
        ws = wb.create_sheet(name)
        width = max(len(r) for r in rows)
        for row in rows:
            ws.append(row + [""] * (width - len(row)))
        for col in range(1, width + 1):
            cell = ws.cell(row=1, column=col)
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(vertical="top", wrap_text=True)
        ws.freeze_panes = "A2"
        if ws.max_row > 1:
            ws.auto_filter.ref = ws.dimensions
        for col in range(1, width + 1):
            longest = max(
                (len(str(ws.cell(row=r, column=col).value or "")) for r in range(1, ws.max_row + 1)),
                default=10,
            )
            ws.column_dimensions[get_column_letter(col)].width = min(max(longest + 2, 10), 60)

    wb.save(xlsx_path)
    return len(tables), sum(ws.max_row for ws in wb.worksheets)


def main() -> None:
    if len(sys.argv) != 3:
        raise SystemExit("usage: md_to_xlsx.py input.md output.xlsx")
    md_path = Path(sys.argv[1])
    xlsx_path = Path(sys.argv[2])
    xlsx_path.parent.mkdir(parents=True, exist_ok=True)
    tables, rows = convert(md_path, xlsx_path)
    print(f"{md_path.name} -> {xlsx_path.name}: {tables} sheets, {rows} rows")


if __name__ == "__main__":
    main()
```

### 8.3 Generate the workbooks

```powershell
$base = "aidlc-docs\inception\requirements"
python scripts\md_to_xlsx.py "$base\requirements.md" aidlc-docs\requirements.xlsx
python scripts\md_to_xlsx.py "$base\brd.md" aidlc-docs\brd.xlsx
python scripts\md_to_xlsx.py "$base\prd.md" aidlc-docs\prd.xlsx
python scripts\md_to_xlsx.py "$base\srs.md" aidlc-docs\srs.xlsx
python scripts\md_to_xlsx.py "$base\personas.md" aidlc-docs\personas.xlsx
python scripts\md_to_xlsx.py "$base\epics.md" aidlc-docs\epics.xlsx
python scripts\md_to_xlsx.py "$base\user-stories.md" aidlc-docs\user-stories.xlsx
python scripts\md_to_xlsx.py "$base\qa-checkpoints.md" aidlc-docs\qa-checkpoints.xlsx
```

Exit: eight workbooks open, no empty sheet, and the per-file ID counts match the Markdown.

```powershell
python -c "from openpyxl import load_workbook; import glob; [print(f, len(load_workbook(f, read_only=True).sheetnames)) for f in sorted(glob.glob('aidlc-docs/*.xlsx'))]"
```

### 8.4 Workflow Planning gate (AI-DLC always stage)

AWS AI-DLC executes Workflow Planning after requirements and stories and before Application Design. It is not optional, and the pipeline's original draft omitted it. Run it now:

1. Load the requirements, personas, stories and QA checkpoints.
2. Determine the phases and depth actually needed for this repository.
3. Write `aidlc-docs/inception/plans/execution-plan.md` with the scope, the phases, the units of work, the risks and the quality gates.
4. Present the plan and wait for explicit approval. Record the approver in `aidlc-docs/audit.md` and mark Workflow Planning complete in `aidlc-docs/aidlc-state.md`.

Do not start Application Design until this gate is approved.

## 9. Phase 6 - Architecture and ERD

```text
@bmad-agent-architect Write aidlc-docs/inception/application-design/architecture.md
and erd.md for the Acme Logistics Project 3 fleet and HR letters system.

Include:
- Mermaid flowchart: Angular console, API, dispatcher worker, SQL Server,
  SMTP adapter, and how they talk.
- Mermaid sequence: assignment eligibility with the Dhaka boundary and 409.
- Mermaid sequence: idempotent trip start and replay.
- Mermaid state: trip lifecycle and refused transitions.
- Mermaid class: tenant, driver, vehicle, document, trip, assignment, rule,
  template, letter.
- Mermaid erDiagram: tables, keys and relationships, matching the migrations.
- Module boundaries, security, audit, deployment and NFR tactics.
- The SQL Server choice and the migration strategy.

End with "BMAD agent: Winston".
```

Validate Mermaid syntax and put a short text fallback under every diagram. Check the ERD table by table against the first migration before approving the design gate.

### 9.1 Application Design gate

AWS AI-DLC requires explicit approval of the design stage. Present `architecture.md` and `erd.md`, record the approver and the date in `aidlc-docs/audit.md`, and mark Application Design complete in `aidlc-docs/aidlc-state.md`. No application code starts before this gate passes.

### 9.2 Units Generation (AI-DLC conditional stage)

The system is not a single unit: identity and tenancy, fleet and eligibility, mobile trips and idempotency, rules and templates, letters and outbox, dry run, console and tests all have separate boundaries. Execute the AI-DLC Units Generation stage:

1. Write `aidlc-docs/inception/plans/unit-plan.md` with each unit's scope, inputs, outputs and dependency order.
2. Map every graded behaviour to at least one unit and every unit to its requirement IDs.
3. Present the unit plan and wait for explicit approval. Record the approver in `aidlc-docs/audit.md`.

### 9.3 Solution skeleton (moved from 4.5)

Only after 9.1 and 9.2 are approved, create the projects with the commands in 4.5. The skeleton carries no feature code. Record the build result in `aidlc-docs/aidlc-state.md` and start the construction loop in section 10.

### 9.4 First build verification

```powershell
dotnet build
dotnet test
cd web; npm ci; npm run build
docker compose up -d mssql; docker compose ps
dotnet run --project api
Invoke-WebRequest http://localhost:5080/health/live
```

Exit: the empty solution builds, both empty test suites pass, the Angular shell builds, SQL Server is healthy, and the API answers its health endpoint. Only then does Code Generation begin at section 10.

## 10. Phase 7 - Database, Migrations and Seed

Sections 10 to 12 execute the AI-DLC Construction phase. For every unit approved in 9.2, run the per-unit design stages that apply (Functional Design, NFR Requirements, NFR Design, Infrastructure Design) and write their summaries under `aidlc-docs/construction/{unit}/`; then write the code-generation plan at `aidlc-docs/construction/plans/{unit}-code-generation-plan.md`, get it approved, and only then generate the code for that unit. Code Generation is always executed and always uses the two-part planning-then-generation rule.

### 10.1 Entities

Tenant, User, RefreshToken, Driver, Vehicle, Document, Trip, Assignment, LetterRule, LetterTemplate, Letter, OutboxMessage, IdempotencyRecord, AuditEntry.

### 10.2 Provider and connection

```xml
<PackageReference Include="Microsoft.EntityFrameworkCore.SqlServer" Version="10.0.0" />
<PackageReference Include="Microsoft.EntityFrameworkCore.Design" Version="10.0.0" PrivateAssets="all" />
```

```csharp
options.UseSqlServer(
    configuration.GetConnectionString("Default"),
    sql => sql.MigrationsAssembly("Acme.Infrastructure"));
```

### 10.3 Migrations and seed

```powershell
docker compose up -d mssql
dotnet ef migrations add InitialCreate --project api --startup-project api
dotnet ef database update --project api --startup-project api
dotnet run --project api
```

Seed on startup, idempotently: three client companies, one user per role, 80 vehicles, 110 drivers, documents on both sides of expiry, English and Bangla templates, two rules.

### 10.4 SQL Server rules

| Rule | Action |
|---|---|
| Bangla text | `nvarchar`, never `varchar` |
| Money | `decimal(18,2)`; rates `decimal(18,4)` |
| Time | `datetime2(3)` in UTC; Dhaka conversion at the boundary |
| Concurrency | `rowversion` on mutable aggregates |
| Collation | Unicode collation; verify Bangla sorting with a seed test |
| Case | Do not rely on case-sensitive identifiers |
| Tenant | `TenantId` on every owned table, indexed first in composite indexes |

## 11. Phase 8 - Build Compliance

| Requirement | Implementation |
|---|---|
| REST API | ASP.NET Core controllers or minimal APIs |
| OpenAPI | Swashbuckle or built-in; export to `docs/api/openapi.yaml` |
| Auth | ASP.NET Core Identity password hashing, JWT access, rotating refresh |
| RBAC | Server-side policies; 403 for a wrong role, 401 for no token |
| Tenancy | Tenant from the token; global query filter; 404 for another company |
| Errors | ProblemDetails; 422 names fields; 401/403/404/409; no stack trace |
| Paging | `page`, `pageSize` capped at 100, `sort`, `filter` |
| Time | Store UTC; display and judge Dhaka |
| Bangla | UTF-8, `nvarchar`, Bangla search and letters |
| Logs | No passwords, tokens or personal data |
| Seed | Three companies, users, fleet, documents, templates, rules |
| One command | `make run` or `docker compose up` |
| Secrets | `.env.example` only; `.env` ignored |
| Mobile | `/api/mobile/v1`, `Idempotency-Key`, replay stored response |

Export the contract:

```powershell
dotnet run --project api --launch-profile http
Invoke-WebRequest http://localhost:5080/swagger/v1/swagger.json -OutFile docs/api/openapi.yaml
```

Adjust the port to the launch profile. The file may be `openapi.yaml`, `swagger.yaml` or `api-docs.yaml`, at most four folders deep. It must match every route the code exposes.

## 12. Phase 9 - Tests

This section is the AI-DLC Build and Test stage. In addition to running the suites, write `aidlc-docs/construction/build-and-test/build-instructions.md`, `unit-test-instructions.md`, `integration-test-instructions.md`, `performance-test-instructions.md` and `build-and-test-summary.md`, then present the summary and wait for explicit approval before the submission phase.

### 12.1 Suites

| Suite | Location | Command |
|---|---|---|
| Unit | `tests/unit` | `dotnet test tests/unit` |
| API | `tests/api` | `dotnet test tests/api` |
| UI | `e2e` | `npx playwright test` |

API tests run against a real SQL Server database created per run, not InMemory, so query filters, indexes and migrations are exercised.

### 12.2 Naming and coverage

Every business rule and edge case has a test named after the case:

```text
Eligibility_WhenDocumentExpiresTodayDhaka_IsValid
Eligibility_WhenDocumentExpiredAtMidnightDhaka_IsBlocked
Assignment_WhenPlannedStartAfterExpiry_IsRefused
TripStart_WhenSameKeyRepeated_ReturnsOriginalResponse
TripStart_WhenSameKeyDifferentBody_ReturnsConflict
VehicleRead_WhenOtherTenant_ReturnsNotFound
RulePublish_WhenConflictKeyExists_ReturnsConflict
RuleEvaluation_WhenLetterInsideCoolDown_IsSuppressed
RuleEvaluation_WhenSubjectReferenceChanges_SendsNewLetterInsideCoolDown
TemplateRender_WhenPlaceholderUnknown_FailsWithoutLetter
Outbox_WhenDeliveryFails_RetriesThenDeadLetters
```

Coverage floors: API 80 percent, console 65 percent. The test command writes a coverage report for each part.

### 12.3 Linters

```powershell
dotnet format --verify-no-changes
cd web; npm run lint; npx prettier --check .
npx prettier --check "aidlc-docs/**/*.md"
```

Zero errors and zero warnings. Never disable a rule to silence a finding.

### 12.4 Playwright

`e2e/playwright.config.ts` starts the API and the console through its `webServer` block, so the checker needs one command. List the folder as a part in `SUBMISSION.md`.

## 13. Phase 10 - Submission Files

### 13.1 README.md

At least 150 words with exactly three headings: `Setup`, `Usage` and `Test`. Each heading carries the exact commands, including database start, migrations, seed, console start and the test command.

### 13.2 SUBMISSION.md

```markdown
# Submission

## About you and the project

| | |
|---|---|
| Name | Learner name |
| Repo | https://github.com/fuadwasi/Acme_Logistics (public) |
| Project | project-3 |
| Track | code |
| Stack | ASP.NET Core API, Angular console, Playwright e2e |

## For the learner list

```yaml
  - name: Learner name
    repo: fuadwasi/Acme_Logistics
    project: project-3
    track: code
    parts:
      - { path: api, stack: dotnet }
      - { path: web, stack: angular }
      - { path: e2e, stack: playwright }
```
```

Replace the learner name before commit. Keep two spaces before `- name`. Every angle-bracket template line must be gone.

### 13.3 Public repository

```powershell
Invoke-RestMethod "https://api.github.com/repos/fuadwasi/Acme_Logistics" | Select-Object private
```

`private` must be `False`.

## 14. Phase 11 - Cleanup

The paper says: write no documents beyond the listed ones.

Archive outside the repository, then remove:

```powershell
git rm docs\project-3-action-plan.md
git rm docs\project-3-requirements.md
git rm docs\project-3-scope-decisions.md
git rm "docs\hr-question-paper-project-3.md"
git rm "docs\High-Level_Requirements_Bangladesh_HR_Employee_Management_Platform.md"
git rm "docs\erp-assessment-dos-and-donts 2.srt"
```

Keep:

- `_bmad/`
- `aidlc-docs/`
- `.aidlc/aidlc-rules/`
- `api/`, `web/`, `tests/`, `e2e/`
- `docs/api/openapi.yaml` only
- `docker-compose.yml`, Dockerfiles and `.dockerignore` files
- `Makefile`, `README.md`, `SUBMISSION.md`, `.env.example`

Verify no AI folder is tracked:

```powershell
git ls-files | Select-String -Pattern "^\.agents/|^\.opencode/|skills-lock\.json|_bmad-output/|^aidlc/"
```

The command must return nothing.

## 15. Phase 12 - Final Audit

- [ ] `git status` is clean
- [ ] `_bmad/` is committed
- [ ] No `.agents/`, `.opencode/`, `skills-lock.json` or `_bmad-output/` tracked
- [ ] `aidlc-docs/` has all nine documents and eight workbooks
- [ ] Every business document has its `BMAD agent:` line
- [ ] No angle-bracket template line in `aidlc-docs/`, `README.md` or `SUBMISSION.md`
- [ ] Architecture and ERD are present as Mermaid with text fallbacks
- [ ] ERD matches the migrations table by table
- [ ] OpenAPI is committed and matches every endpoint
- [ ] SQL Server migrations and seed are committed and run on an empty database
- [ ] `.env.example` is complete; no `.env`, password, key or token in history
- [ ] `make install`, `make run` and `make test` work from a clean clone
- [ ] Tests pass; coverage floors met; linters clean
- [ ] README has Setup, Usage and Test, at least 150 words
- [ ] `SUBMISSION.md` is filled with project-3 and the three parts
- [ ] The repository is public
- [ ] No extra document remains in the submission
- [ ] Each graded behaviour demonstrable in Swagger

Run the secret scan one last time:

```powershell
git log -p | Select-String -Pattern "SA_PASSWORD=|Password=|ApiKey|BEGIN PRIVATE KEY|ghp_"
```

Any hit means the history is not clean; rotate the value and rewrite the history before pushing.

## 16. Phase 13 - Hand-in

```powershell
git switch main
git pull --ff-only
git tag submission-v1
git push origin main --tags
```

Then send the repository link to the trainer. Only the last commit before the deadline is read, so do not push afterwards.

## 17. Command Appendix

```powershell
# Tools
dotnet --version
node --version
docker --version
python --version

# Database
docker compose up -d mssql
dotnet ef migrations add InitialCreate --project api --startup-project api
dotnet ef database update --project api --startup-project api

# Build and run
dotnet build
dotnet run --project api
cd web; npm start

# Test
dotnet test tests/unit
dotnet test tests/api
cd e2e; npx playwright test
make test

# Lint
dotnet format --verify-no-changes
cd web; npm run lint
npx prettier --check .

# Documents
python scripts\md_to_xlsx.py aidlc-docs\inception\requirements\brd.md aidlc-docs\brd.xlsx

# Submission
git tag submission-v1
git push origin main --tags
```

## 18. Prompt Appendix

| Purpose | Prompt opening |
|---|---|
| Start AI-DLC | `Using AI-DLC, start the Project 3 Fleet and HR Letters project from the brief in docs/hr-question-paper-project-3.md` |
| Requirements | `@bmad-agent-analyst Write aidlc-docs/inception/requirements/requirements.md` |
| BRD | `@bmad-agent-analyst Write aidlc-docs/inception/requirements/brd.md` |
| PRD | `@bmad-agent-pm Write aidlc-docs/inception/requirements/prd.md` |
| SRS | `@bmad-agent-pm Write aidlc-docs/inception/requirements/srs.md` |
| Personas | `@bmad-agent-ux-designer Write aidlc-docs/inception/requirements/personas.md` |
| Epics | `@bmad-agent-po Write aidlc-docs/inception/requirements/epics.md` |
| Stories | `@bmad-agent-po Write aidlc-docs/inception/requirements/user-stories.md` |
| QA | `@bmad-agent-po Write aidlc-docs/inception/requirements/qa-checkpoints.md` |
| Architecture | `@bmad-agent-architect Write aidlc-docs/inception/application-design/architecture.md and erd.md` |

## 19. Stop Conditions

Stop and ask before:

- Making the repository public or changing its visibility.
- Force-pushing or rewriting history.
- Deleting `docs/` or any tracked document.
- Committing a value that looks like a secret.
- Changing the SUBMISSION `project` value from project-3.
- Switching from SQL Server Compose to another database.
- Editing anything under `.aidlc/aidlc-rules/`.
- Merging a branch that skips a failing test or a lint finding.

## 20. Definition of Done

- All six graded behaviours work in Swagger with seed data.
- The console signs in, manages users and drives the graded screens.
- Every rule and edge case has a named passing test.
- The plan documents, the architecture and the ERD are approved and complete.
- The submission passes the Phase 12 checklist.
- The tag is pushed before the deadline and the link is sent.

BMAD agent: Mary
