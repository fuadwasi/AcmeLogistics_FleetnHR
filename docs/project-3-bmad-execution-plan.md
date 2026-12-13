# Project 3 - BMAD + AI-DLC Execution Runbook

> **Status:** Working guide - 2026-12-13 - **Branch:** `main`
> **IMPORTANT:** This is an internal runbook. It is not a submission document. Remove it before hand-in at Phase 17.
> **Purpose:** The exact order, prompts, commands and checks to finish the BMAD document pass, approve the design gate and build Project 3.
> **Companion:** `docs/project-3-full-execution-pipeline.md`, `docs/project-3-action-plan.md`, `docs/project-3-requirements.md`.

---

## 1. Purpose

This runbook turns the pipeline into an exact sequence for this repository.

It is written for the current situation:

- The business documents already exist.
- The corrected decisions D-01, D-02 and D-03 are already applied.
- BMAD 7.2.1 is installed in `_bmad/`.
- The design gate is still **Pending**.
- No feature code exists.

The BMAD pass is therefore a **re-authoring and question-and-answer pass**: each agent reads the existing file, asks questions, the learner answers, and the agent updates the file. It is not a fresh project and it must not silently revert the corrected decisions.

---

## 2. Locked defaults

| Decision | Value |
|---|---|
| Repository | `C:\00_WorkingDir\LnD\Acme_Logistics` |
| Remote | `https://github.com/fuadwasi/AcmeLogistics_FleetnHR` |
| Branch | `main` |
| BMAD | 7.2.1, installed at `_bmad/` |
| BMAD project name | `Acme_Logistics` |
| BMAD design system | blank |
| BMAD repo topology | `monorepo` |
| BMAD normal output folder | `_bmad-output/`; override to `aidlc-docs/` in every prompt |
| Stack | ASP.NET Core .NET 10, EF Core, SQL Server 2022, Angular, Playwright |
| Database | SQL Server 2022 through Docker Compose |
| Weekend | Friday and Saturday |
| Time zone | Asia/Dhaka for dates, deadlines and display; UTC for storage |
| Documents | 8 Markdown business documents and 8 Excel companions |
| Architecture | Mermaid in `aidlc-docs/inception/application-design/` |
| Design gate | Must be explicitly approved before any code |
| Commit style | `feat`, `fix`, `refactor`, `docs`, `test`, `chore` only |

### 2.1 Decisions that must survive the BMAD pass

| ID | Corrected decision |
|---|---|
| D-01 | A future expiry is valid. Invalid means missing or unparseable, an expiry not after the issue date, or a future issue date. |
| D-02 | Every letter rule requires approved English and Bangla templates. English-only and Bangla-only rules are out of scope in v1. Warning rules use document type None. |
| D-03 | The subject reference is `DocumentType:DocumentNumber:IssueDate`, not a database row id. The cool-down is keyed on driver, letter event and subject reference across rule versions. The exact-rule unique key remains the primary duplicate guard. |

If a BMAD agent proposes a different rule, stop and ask the learner before accepting it. Record the final choice in the SRS revision note.

---

## 3. Current state

| Item | State |
|---|---|
| BMAD runtime | Installed at `_bmad/`, version 7.2.1 |
| `_bmad/` tracked in git | No, currently untracked |
| Business documents | 8 Markdown and 8 Excel companions |
| Requirements decisions | D-01 to D-16 in `srs.md` |
| Corrected decisions | D-01, D-02 and D-03 applied |
| Stories | 26 stories, 107 Given/When/Then criteria |
| QA | 109 checkpoints |
| Architecture | 7 Mermaid diagrams with text fallbacks |
| ERD | Mermaid ERD with keys, indexes and RLS |
| Design gate | Pending |
| Feature code | None |
| Solution skeleton | Not created |
| `tests/` and `e2e/` | Not created |
| `docs/api/openapi.yaml` | Not created |
| Docker | Not installed |
| GNU Make | Not installed |
| .NET SDK | 11.0.101 installed; the SRS and pipeline target .NET 10 |
| Backup | `C:\Users\BS01668\AppData\Local\Temp\opencode\acme-bmad-backup-2026-12-13` |

### 3.1 What this runbook does not do

- It does not write feature code before the design gate.
- It does not edit `.aidlc/aidlc-rules/`.
- It does not change the public repository visibility.
- It does not rewrite git history.
- It does not delete tracked documents.
- It does not commit a secret.

---

## 4. Phase 0 - Pre-flight

### 4.1 Verify BMAD is installed

```powershell
Test-Path "_bmad\config.toml"
Get-Content "_bmad\config.toml"
```

Expected:

```toml
[core]
project_name = "Acme_Logistics"
output_folder = "{project-root}/_bmad-output"

[modules.core-tools]
design_system = ""

[modules.method]
repo_topology = "monorepo"
```

### 4.2 Back up the current documents

```powershell
$dest = "C:\Users\BS01668\AppData\Local\Temp\opencode\acme-bmad-backup-$(Get-Date -Format yyyyMMdd-HHmm)"
New-Item -ItemType Directory -Force -Path $dest | Out-Null
Copy-Item "aidlc-docs" $dest -Recurse -Force
"Backup: $dest"
```

Do not skip this. The BMAD agents may rewrite whole files.

### 4.3 Commit the BMAD runtime

```powershell
git add _bmad
git commit -m "chore: install bmad project runtime"
```

`_bmad/` is expected in the submission per pipeline section 2. `_bmad-output/` stays ignored.

### 4.4 Confirm the design gate is still pending

```powershell
Select-String -Path "aidlc-docs\aidlc-state.md" -Pattern "Design gate before code|Current Stage"
```

Expected: the gate row says **Pending** and no feature code exists.

### 4.5 Confirm the current validation baseline

```powershell
$docs = Get-ChildItem aidlc-docs -Recurse -Filter *.md
(Select-String -Path $docs.FullName -Pattern '<[A-Za-z][^>]*>').Count
(Select-String -Path "aidlc-docs\inception\requirements\requirement-verification-questions.md" -Pattern '\[Answer\]:\s*$').Count
```

Expected: `0` and `0`.

---

## 5. Phase 1 - Mary: requirements

**Agent:** `bmad-agent-analyst` (Mary)
**File:** `aidlc-docs/inception/requirements/requirements.md`
**Chat:** fresh chat

### 5.1 Start

Type:

```text
bmad-agent-analyst
```

### 5.2 Paste this prompt

```text
You are Mary, the Business Analyst.

Work on Acme Logistics Project 3 - Fleet and HR Letters.

Read the current file at aidlc-docs/inception/requirements/requirements.md in full before changing anything. Ask me clarifying questions before you rewrite it. I will answer in chat. Update the file in place. Do not create a new project, a new document set or application code.

Cover the six graded behaviours, sign-in, user administration, the ten console screens, stable requirement IDs, testable statements and verification. Keep the existing IDs. Point the brief's three open questions at the SRS decisions.

Preserve these corrected decisions:
- D-01: a future expiry is valid; invalid means missing or unparseable, an expiry not after the issue date, or a future issue date.
- D-02: every letter rule requires approved English and Bangla templates; English-only and Bangla-only rules are out of scope in v1; warning rules use document type None.
- D-03: the subject reference is DocumentType:DocumentNumber:IssueDate, not a database row id; the cool-down is keyed on driver, letter event and subject reference across rule versions; the exact-rule unique key remains the primary duplicate guard.

Write to aidlc-docs/inception/requirements/requirements.md.
End with "BMAD agent: Mary".
No angle-bracket placeholders.
```

### 5.3 Expected questions

Mary may ask about scope, actors, permissions, error codes, paging, Dhaka boundaries, bilingual search or the console cut line. Answer from the brief and the SRS. Do not add a dispatch board, mobile app, GPS, fuel, maintenance or bulk download.

### 5.4 After Mary writes

Check:

```powershell
Get-Content "aidlc-docs\inception\requirements\requirements.md" | Select-Object -Last 3
Select-String -Path "aidlc-docs\inception\requirements\requirements.md" -Pattern "D-01|D-02|D-03" | Select-Object -First 6
```

Expected: `BMAD agent: Mary`; D-01, D-02 and D-03 still correct; the six graded behaviours still explicit.

Regenerate the Excel companion:

```powershell
python scripts\md_to_xlsx.py "aidlc-docs\inception\requirements\requirements.md" "aidlc-docs\requirements.xlsx"
```

---

## 6. Phase 2 - Mary: BRD

**Agent:** `bmad-agent-analyst` (Mary)
**File:** `aidlc-docs/inception/requirements/brd.md`
**Chat:** fresh chat, or the same Mary chat after requirements is accepted

### 6.1 Prompt

```text
You are Mary, the Business Analyst.

Work on Acme Logistics Project 3 - Fleet and HR Letters.

Read the current file at aidlc-docs/inception/requirements/brd.md in full before changing anything. Ask me clarifying questions before you rewrite it. I will answer in chat. Update the file in place. Do not create a new project, a new document set or application code.

Cover the business context, the police incident, scope in and out, stakeholders, measurable objectives, business requirements and business rules. Every business requirement must have an owner, a source and a verification. Keep the existing BR and BRR IDs.

Preserve these corrected decisions:
- D-01: a future expiry is valid; invalid means missing or unparseable, an expiry not after the issue date, or a future issue date.
- D-02: every letter rule requires approved English and Bangla templates; English-only and Bangla-only rules are out of scope in v1; warning rules use document type None.
- D-03: the subject reference is DocumentType:DocumentNumber:IssueDate, not a database row id; the cool-down is keyed on driver, letter event and subject reference across rule versions; the exact-rule unique key remains the primary duplicate guard.

Write to aidlc-docs/inception/requirements/brd.md.
End with "BMAD agent: Mary".
No angle-bracket placeholders.
```

### 6.2 Check

```powershell
Get-Content "aidlc-docs\inception\requirements\brd.md" | Select-Object -Last 3
Select-String -Path "aidlc-docs\inception\requirements\brd.md" -Pattern "BRR-02|BRR-09|BRR-11"
```

Expected: `BMAD agent: Mary`; the business rules match the corrected decisions.

```powershell
python scripts\md_to_xlsx.py "aidlc-docs\inception\requirements\brd.md" "aidlc-docs\brd.xlsx"
```

---

## 7. Phase 3 - John: PRD

**Agent:** `bmad-agent-pm` (John)
**File:** `aidlc-docs/inception/requirements/prd.md`
**Chat:** fresh chat

### 7.1 Start

Type:

```text
bmad-agent-pm
```

### 7.2 Prompt

```text
You are John, the Product Manager.

Work on Acme Logistics Project 3 - Fleet and HR Letters.

Read the current file at aidlc-docs/inception/requirements/prd.md in full before changing anything. Ask me clarifying questions before you rewrite it. I will answer in chat. Update the file in place. Do not create a new project, a new document set or application code.

Cover product vision, roles, features, user journeys, the ten console screens, release phases and success measures. Tie every feature to requirement IDs. Keep the release scope at ten console screens and no dispatch board.

Preserve these corrected decisions:
- D-01: a future expiry is valid; invalid means missing or unparseable, an expiry not after the issue date, or a future issue date.
- D-02: every letter rule requires approved English and Bangla templates; English-only and Bangla-only rules are out of scope in v1; warning rules use document type None.
- D-03: the subject reference is DocumentType:DocumentNumber:IssueDate, not a database row id; the cool-down is keyed on driver, letter event and subject reference across rule versions; the exact-rule unique key remains the primary duplicate guard.

Write to aidlc-docs/inception/requirements/prd.md.
End with "BMAD agent: John".
No angle-bracket placeholders.
```

### 7.3 Check

```powershell
Get-Content "aidlc-docs\inception\requirements\prd.md" | Select-Object -Last 3
```

Expected: `BMAD agent: John`; ten screens; every feature mapped to requirement IDs.

```powershell
python scripts\md_to_xlsx.py "aidlc-docs\inception\requirements\prd.md" "aidlc-docs\prd.xlsx"
```

---

## 8. Phase 4 - John: SRS

**Agent:** `bmad-agent-pm` (John)
**File:** `aidlc-docs/inception/requirements/srs.md`
**Chat:** fresh chat, or the same John chat after the PRD is accepted

### 8.1 Prompt

```text
You are John, the Product Manager.

Work on Acme Logistics Project 3 - Fleet and HR Letters.

Read the current file at aidlc-docs/inception/requirements/srs.md in full before changing anything. Ask me clarifying questions before you rewrite it. I will answer in chat. Update the file in place. Do not create a new project, a new document set or application code.

Cover interfaces, data requirements, non-functional requirements with measurable targets, security and privacy, verification methods, and the stack decision. Justify SQL Server. Keep the endpoint catalogue and the error contract with 422, 401, 403, 404 and 409. Keep UTC storage and Dhaka display.

Preserve these corrected decisions, and keep them in the Decision summary and the detailed sections:
- D-01: a future expiry is valid; invalid means missing or unparseable, an expiry not after the issue date, or a future issue date.
- D-02: every letter rule requires approved English and Bangla templates; English-only and Bangla-only rules are out of scope in v1; warning rules use document type None. The conflict key is reserved for both languages.
- D-03: the subject reference is DocumentType:DocumentNumber:IssueDate, not a database row id; the cool-down is keyed on driver, letter event and subject reference across rule versions; the exact-rule unique key remains the primary duplicate guard.

Add or keep a revision note that records the 2026-12-13 corrections.

Write to aidlc-docs/inception/requirements/srs.md.
End with "BMAD agent: John".
No angle-bracket placeholders.
```

### 8.2 Check

```powershell
Get-Content "aidlc-docs\inception\requirements\srs.md" | Select-Object -Last 3
Select-String -Path "aidlc-docs\inception\requirements\srs.md" -Pattern "D-01|D-02|D-03|Revision note" | Select-Object -First 12
```

Expected: `BMAD agent: John`; the three corrected decisions and the revision note are present.

```powershell
python scripts\md_to_xlsx.py "aidlc-docs\inception\requirements\srs.md" "aidlc-docs\srs.xlsx"
```

---

## 9. Phase 5 - Sally: personas

**Agent:** `bmad-agent-ux-designer` (Sally)
**File:** `aidlc-docs/inception/requirements/personas.md`
**Chat:** fresh chat

### 9.1 Start

Type:

```text
bmad-agent-ux-designer
```

### 9.2 Prompt

```text
You are Sally, the UX Designer.

Work on Acme Logistics Project 3 - Fleet and HR Letters.

Read the current file at aidlc-docs/inception/requirements/personas.md in full before changing anything. Ask me clarifying questions before you rewrite it. I will answer in chat. Update the file in place. Do not create a new project, a new document set or application code.

Cover the fleet manager, the HR officer, the driver, the company administrator and the platform administrator. Include goals, pains, key journeys, language needs and accessibility needs. Keep the persona-to-story map.

Preserve the corrected decisions where they affect a persona:
- D-01: a future expiry is valid; invalid means missing or unparseable, an expiry not after the issue date, or a future issue date.
- D-02: every letter is available in English and Bangla; a Bangla reader is never sent an English-only letter.
- D-03: a renewed document can produce a new letter; a re-record of the same document does not.

Write to aidlc-docs/inception/requirements/personas.md.
End with "BMAD agent: Sally".
No angle-bracket placeholders.
```

### 9.3 Check

```powershell
Get-Content "aidlc-docs\inception\requirements\personas.md" | Select-Object -Last 3
```

Expected: `BMAD agent: Sally`; five personas; language and accessibility needs present.

```powershell
python scripts\md_to_xlsx.py "aidlc-docs\inception\requirements\personas.md" "aidlc-docs\personas.xlsx"
```

---

## 10. Phase 6 - Sofia: epics

**Agent:** `bmad-agent-po` (Sofia)
**File:** `aidlc-docs/inception/requirements/epics.md`
**Chat:** fresh chat

### 10.1 Start

Type:

```text
bmad-agent-po
```

### 10.2 Prompt

```text
You are Sofia, the Product Owner.

Work on Acme Logistics Project 3 - Fleet and HR Letters.

Read the current file at aidlc-docs/inception/requirements/epics.md in full before changing anything. Ask me clarifying questions before you rewrite it. I will answer in chat. Update the file in place. Do not create a new project, a new document set or application code.

Keep eight epics: identity and users, tenancy and audit, fleet data, document eligibility, assignment gate and dispatch, mobile trips and idempotency, rules and letters, and dry run plus console and release quality. Map every epic to features, requirement IDs and stories. Keep the epic-to-story map.

Preserve the corrected decisions where they affect an epic:
- D-01: a future expiry is valid; invalid means missing or unparseable, an expiry not after the issue date, or a future issue date.
- D-02: every rule requires English and Bangla templates; warning rules use document type None.
- D-03: the cool-down is keyed on driver, letter event and subject reference across rule versions.

Write to aidlc-docs/inception/requirements/epics.md.
End with "BMAD agent: Sofia".
No angle-bracket placeholders.
```

### 10.3 Check

```powershell
Get-Content "aidlc-docs\inception\requirements\epics.md" | Select-Object -Last 3
```

Expected: `BMAD agent: Sofia`; eight epics; every graded item mapped.

```powershell
python scripts\md_to_xlsx.py "aidlc-docs\inception\requirements\epics.md" "aidlc-docs\epics.xlsx"
```

---

## 11. Phase 7 - Sofia: user stories

**Agent:** `bmad-agent-po` (Sofia)
**File:** `aidlc-docs/inception/requirements/user-stories.md`
**Chat:** fresh chat, or the same Sofia chat after epics is accepted

### 11.1 Prompt

```text
You are Sofia, the Product Owner.

Work on Acme Logistics Project 3 - Fleet and HR Letters.

Read the current file at aidlc-docs/inception/requirements/user-stories.md in full before changing anything. Ask me clarifying questions before you rewrite it. I will answer in chat. Update the file in place. Do not create a new project, a new document set or application code.

Keep at least 18 vertical stories; the current set has 26. Every story has an actor, an action, a value, a priority, an epic, a persona, named tests and at least three Given/When/Then acceptance criteria covering a happy path and one refusal or edge case. Every graded behaviour has at least one story. Keep the existing story and test IDs.

Preserve the corrected decisions in the acceptance criteria:
- D-01: a future expiry is valid; invalid means missing or unparseable, an expiry not after the issue date, or a future issue date.
- D-02: every rule requires English and Bangla templates; warning rules use document type None.
- D-03: the subject reference is DocumentType:DocumentNumber:IssueDate; a re-record with the same business key does not create a new episode; the cool-down is keyed on driver, letter event and subject reference across rule versions.

Write to aidlc-docs/inception/requirements/user-stories.md.
End with "BMAD agent: Sofia".
No angle-bracket placeholders.
```

### 11.2 Check

```powershell
Get-Content "aidlc-docs\inception\requirements\user-stories.md" | Select-Object -Last 3
(Select-String -Path "aidlc-docs\inception\requirements\user-stories.md" -Pattern '^\d+\. \*\*Given\*\*').Count
```

Expected: `BMAD agent: Sofia`; at least 78 criteria for 26 stories, and the current set should stay at 107 or grow.

Regenerate the story workbook:

```powershell
python scripts\user_stories_to_xlsx.py "aidlc-docs\inception\requirements\user-stories.md" "aidlc-docs\user-stories.xlsx"
```

---

## 12. Phase 8 - Sofia: QA checkpoints

**Agent:** `bmad-agent-po` (Sofia)
**File:** `aidlc-docs/inception/requirements/qa-checkpoints.md`
**Chat:** fresh chat, or the same Sofia chat after stories is accepted

### 12.1 Prompt

```text
You are Sofia, the Product Owner.

Work on Acme Logistics Project 3 - Fleet and HR Letters.

Read the current file at aidlc-docs/inception/requirements/qa-checkpoints.md in full before changing anything. Ask me clarifying questions before you rewrite it. I will answer in chat. Update the file in place. Do not create a new project, a new document set or application code.

Turn the acceptance criteria into regression checkpoints. Include Friday and Saturday weekend, Dhaka time, own-record 404, Bangla and English, 422/401/403/404/409, expiry boundaries, missing and invalid expiry, idempotent retry, cool-down, conflict, template safety and dry run. Every story test must appear in QA. Keep the edge-case register.

Preserve the corrected decisions:
- D-01: a future expiry is valid; invalid means missing or unparseable, an expiry not after the issue date, or a future issue date.
- D-02: every rule requires English and Bangla templates; warning rules use document type None.
- D-03: a re-record with the same business key does not create a new episode; the cool-down is keyed on driver, letter event and subject reference across rule versions.

Write to aidlc-docs/inception/requirements/qa-checkpoints.md.
End with "BMAD agent: Sofia".
No angle-bracket placeholders.
```

### 12.2 Check

```powershell
Get-Content "aidlc-docs\inception\requirements\qa-checkpoints.md" | Select-Object -Last 3
(Select-String -Path "aidlc-docs\inception\requirements\qa-checkpoints.md" -Pattern '^\| QA-\d+').Count
```

Expected: `BMAD agent: Sofia`; at least 109 checkpoints.

```powershell
python scripts\md_to_xlsx.py "aidlc-docs\inception\requirements\qa-checkpoints.md" "aidlc-docs\qa-checkpoints.xlsx"
```

---

## 13. Phase 9 - Validate and regenerate Excel

Run every command. Do not skip a failed check.

### 13.1 Agent lines and angle brackets

```powershell
$docs = Get-ChildItem aidlc-docs -Recurse -Filter *.md
$docs | ForEach-Object {
  "$($_.Name): $((Select-String -Path $_.FullName -Pattern 'BMAD agent:').Line)"
}
(Select-String -Path $docs.FullName -Pattern '<[A-Za-z][^>]*>').Count
```

Expected: every business and design document prints an agent line; the angle count is `0`.

### 13.2 Blank answers

```powershell
(Select-String -Path "aidlc-docs\inception\requirements\requirement-verification-questions.md" -Pattern '\[Answer\]:\s*$').Count
```

Expected: `0`.

### 13.3 Story-to-QA trace

```powershell
@'
import re, pathlib
root = pathlib.Path('aidlc-docs/inception/requirements')
story = (root/'user-stories.md').read_text(encoding='utf-8')
qa = (root/'qa-checkpoints.md').read_text(encoding='utf-8')
tests = set(re.findall(r'\(`([^`]+)`\)', story))
qa_tests = set(re.findall(r'`([A-Za-z][A-Za-z0-9_]+)`', qa))
print('criteria', len(re.findall(r'^\d+\. \*\*Given\*\*', story, re.M)))
print('missing from qa', sorted(tests - qa_tests))
'@ | python -
```

Expected: `missing from qa []`.

### 13.4 Regenerate all 8 workbooks

```powershell
$base = "aidlc-docs\inception\requirements"
python scripts\md_to_xlsx.py "$base\requirements.md" aidlc-docs\requirements.xlsx
python scripts\md_to_xlsx.py "$base\brd.md" aidlc-docs\brd.xlsx
python scripts\md_to_xlsx.py "$base\prd.md" aidlc-docs\prd.xlsx
python scripts\md_to_xlsx.py "$base\srs.md" aidlc-docs\srs.xlsx
python scripts\md_to_xlsx.py "$base\personas.md" aidlc-docs\personas.xlsx
python scripts\md_to_xlsx.py "$base\epics.md" aidlc-docs\epics.xlsx
python scripts\user_stories_to_xlsx.py "$base\user-stories.md" aidlc-docs\user-stories.xlsx
python scripts\md_to_xlsx.py "$base\qa-checkpoints.md" aidlc-docs\qa-checkpoints.xlsx
```

### 13.5 Workbook check

```powershell
python -c "from openpyxl import load_workbook; import glob, os; [print(os.path.basename(f), len(load_workbook(f, read_only=True).sheetnames), [r[1].value for r in load_workbook(f, read_only=True)['Document Info'].iter_rows() if r[1].value and str(r[1].value).startswith('BMAD agent:')]) for f in sorted(glob.glob('aidlc-docs/*.xlsx'))]"
```

Expected: 8 workbooks, each with a `BMAD agent: ...` attribution.

### 13.6 Update state and audit

Append a block to `aidlc-docs/audit.md` with:

- timestamp
- the agent prompts used
- the files changed
- the validation result
- any decision changed or preserved

Update `aidlc-docs/aidlc-state.md` with the BMAD pass status.

---

## 14. Phase 10 - Workflow Planning refresh

Run pipeline section 8.4.

1. Re-read the updated requirements, personas, stories and QA checkpoints.
2. Update `aidlc-docs/inception/plans/execution-plan.md` if scope, units, risks or gates changed.
3. Keep the Mermaid workflow visualization and its text fallback.
4. Present the plan for explicit approval.
5. Record the approval in `audit.md` and mark Workflow Planning complete in `aidlc-state.md`.

Approval phrase:

```text
I approve the refreshed Workflow Planning for Project 3. Continue to architecture and ERD.
```

Do not start architecture before this approval.

---

## 15. Phase 11 - Architecture and ERD

**Agent:** `bmad-agent-architect` (Winston)
**Files:** `architecture.md`, `erd.md`
**Chat:** fresh chat

### 15.1 Start

Type:

```text
bmad-agent-architect
```

### 15.2 Prompt

```text
You are Winston, the System Architect.

Work on Acme Logistics Project 3 - Fleet and HR Letters.

Read the current files at aidlc-docs/inception/application-design/architecture.md and aidlc-docs/inception/application-design/erd.md in full before changing anything. Ask me clarifying questions before you rewrite them. I will answer in chat. Update both files in place. Do not create a new project, a new document set or application code.

Keep the seven Mermaid diagrams and a short text fallback under every diagram: context, components, assignment eligibility, idempotent trip start, trip lifecycle, domain class and deployment. Keep the ERD table by table consistent with the planned migrations, with keys, indexes, row-level security and migration parity.

Preserve these corrected decisions:
- D-01: a future expiry is valid; invalid means missing or unparseable, an expiry not after the issue date, or a future issue date.
- D-02: every rule requires English and Bangla templates; warning rules use document type None; the conflict key is reserved for both languages.
- D-03: the subject reference is DocumentType:DocumentNumber:IssueDate, not a row id; the cool-down is keyed on driver, letter event and subject reference across rule versions; the Letter and LetterSuppression tables carry EventType; the exact-rule unique key remains.

Write to aidlc-docs/inception/application-design/architecture.md and aidlc-docs/inception/application-design/erd.md.
End each with "BMAD agent: Winston".
No angle-bracket placeholders.
```

### 15.3 Check

```powershell
(Select-String -Path "aidlc-docs\inception\application-design\architecture.md" -Pattern '```mermaid').Count
Get-Content "aidlc-docs\inception\application-design\architecture.md" | Select-Object -Last 3
Get-Content "aidlc-docs\inception\application-design\erd.md" | Select-Object -Last 3
```

Expected: 7 Mermaid blocks in architecture; both files end with `BMAD agent: Winston`.

### 15.4 Design gate approval

Exact phrase:

```text
I approve the AI-DLC Application Design gate for Project 3. The architecture, ERD and corrected decisions are accepted. Continue to Units Generation.
```

Then:

1. Append the approval to `audit.md` with timestamp and exact input.
2. Change the Application Design gate row in `aidlc-state.md` to `Approved`.
3. Keep `Current Stage` at INCEPTION until the unit gate is also approved.

---

## 16. Phase 12 - Units Generation refresh

Run pipeline section 9.2.

1. Re-read the updated stories and design.
2. Update `aidlc-docs/inception/application-design/unit-of-work.md`.
3. Update `unit-of-work-dependency.md` and `unit-of-work-story-map.md`.
4. Confirm every story is assigned to exactly one unit.
5. Confirm every graded item maps to at least one unit.
6. Present the unit plan for explicit approval.
7. Record the approver in `audit.md`.

Approval phrase:

```text
I approve the Units Generation gate for Project 3. Start U-01 Platform foundation.
```

Then change the unit gate row to `Approved` and set `Current Stage` to `CONSTRUCTION - U-01 Platform foundation`.

The pipeline names `aidlc-docs/inception/plans/unit-plan.md`; this repository uses `unit-of-work-plan.md` plus the three unit artifacts. Keep that deviation recorded.

---

## 17. Phase 13 - Solution skeleton and first build

Only after the design gate and unit gate are approved.

### 17.1 Skeleton

```powershell
dotnet new sln -n Acme
dotnet new webapi -n Acme.Api -o api
dotnet new xunit -n Acme.UnitTests -o tests/unit
dotnet new xunit -n Acme.ApiTests -o tests/api
dotnet sln add api/Acme.Api.csproj tests/unit/Acme.UnitTests.csproj tests/api/Acme.ApiTests.csproj
npx --yes @angular/cli@latest new web --routing --style=scss --skip-git --package-manager=npm
```

Use the clean-layer layout in `unit-of-work.md`: Domain, Application, Infrastructure, API.

### 17.2 First build verification

```powershell
dotnet build
dotnet test
cd web; npm ci; npm run build
docker compose up -d mssql; docker compose ps
dotnet run --project api
Invoke-WebRequest http://localhost:5080/health/live
```

Record the build result in `aidlc-state.md`.

### 17.3 Environment blockers

| Blocker | Fix |
|---|---|
| Docker not installed | Install Docker Desktop or an equivalent engine |
| GNU Make not installed | Install Make, or document a supported alternative |
| .NET 10 not installed | Install .NET 10, or change the SRS and Dockerfiles to .NET 11 and record the reason |
| `_bmad/` untracked | Commit `chore: install bmad project runtime` |

---

## 18. Phase 14 - Construction units

For each unit, run the AI-DLC per-unit loop:

1. Functional Design.
2. NFR Requirements.
3. NFR Design.
4. Infrastructure Design.
5. Code Generation plan.
6. Approval of the plan.
7. Code and tests.
8. Swagger demonstration.
9. Typed commit.
10. State and audit update.

| Wave | Unit | Main outcome |
|---|---|---|
| 1 | U-01 Platform foundation | Sign-in, users, roles, tenancy, audit |
| 2 | U-02 Fleet and documents | Vehicles, drivers, documents, Dhaka status |
| 3 | U-03 Eligibility and assignment | Expired document refused with 409 |
| 4 | U-04 Mobile and idempotency | Ten retries produce one trip |
| 5 | U-05 Templates and rules | Rule publishes, conflict refused, safe render |
| 6 | U-06 Letters and outbox | One letter per episode, retry and dead-letter |
| 7 | U-07 Dry run and read models | Dry run writes nothing and agrees with live |
| 8 | U-08 Console and release | Ten screens, OpenAPI, coverage, lint, README |

### 18.1 U-01 start prompt

```text
Using AI-DLC, start U-01 Platform foundation for Project 3.

Run Functional Design, NFR Requirements, NFR Design and Infrastructure Design.
Create the code-generation plan at
aidlc-docs/construction/plans/U-01-code-generation-plan.md.
Do not write feature code until I approve the plan.
Keep the corrected D-01, D-02 and D-03 decisions.
No feature code outside the approved unit plan.
```

### 18.2 U-01 code plan approval phrase

```text
I approve the U-01 code generation plan. Start code generation.
```

Repeat the same pattern for U-02 to U-08 with the unit name and plan path.

---

## 19. Phase 15 - Build and test

Run pipeline section 12.

```powershell
dotnet test tests/unit
dotnet test tests/api
cd e2e; npx playwright test
make test
make lint
```

Write the five instruction files under `aidlc-docs/construction/build-and-test/`:

- `build-instructions.md`
- `unit-test-instructions.md`
- `integration-test-instructions.md`
- `performance-test-instructions.md`
- `build-and-test-summary.md`

Coverage floors: API 80 percent, console 65 percent. Present the summary and wait for explicit approval.

---

## 20. Phase 16 - Submission files

1. Export OpenAPI to `docs/api/openapi.yaml` and verify every route.
2. Finalise `README.md` with Setup, Usage and Test, at least 150 words.
3. Finalise `SUBMISSION.md` with the actual public repository `fuadwasi/AcmeLogistics_FleetnHR`.
4. Confirm `.env.example` has placeholders only and `.env` is ignored.
5. Confirm no secret is in history.
6. Confirm `_bmad/` is committed and `_bmad-output/` is ignored.
7. Confirm 8 Markdown business documents and 8 Excel companions.
8. Confirm the ERD matches the migrations.

---

## 21. Phase 17 - Cleanup, final audit and hand-in

### 21.1 Cleanup

Archive the working `docs/` files outside the repository, then remove them, keeping `docs/api/openapi.yaml`.

```powershell
git rm docs\project-3-action-plan.md
git rm docs\project-3-requirements.md
git rm docs\project-3-scope-decisions.md
git rm docs\project-3-full-execution-pipeline.md
git rm docs\project-3-pipeline-aidlc-verification.md
git rm docs\project-3-bmad-execution-plan.md
git rm "docs\hr-question-paper-project-3.md"
git rm "docs\High-Level_Requirements_Bangladesh_HR_Employee_Management_Platform.md"
git rm "docs\erp-assessment-dos-and-donts 2.srt"
```

### 21.2 Final audit

- [ ] `git status` is clean
- [ ] `_bmad/` is committed
- [ ] No `.agents/`, `.opencode/`, `skills-lock.json` or `_bmad-output/` is tracked
- [ ] 8 Markdown business documents and 8 Excel companions
- [ ] Every business document has its `BMAD agent:` line
- [ ] No angle-bracket template line
- [ ] Architecture and ERD are Mermaid with text fallbacks
- [ ] ERD matches the migrations table by table
- [ ] OpenAPI is committed and matches every endpoint
- [ ] SQL Server migrations and seed run on an empty database
- [ ] `.env.example` is complete; no secret in history
- [ ] `make install`, `make run` and `make test` work from a clean clone
- [ ] Tests pass; coverage floors met; lint clean
- [ ] README has Setup, Usage and Test
- [ ] `SUBMISSION.md` is filled with project-3 and the three parts
- [ ] The repository is public
- [ ] No extra document remains in the submission

### 21.3 Hand-in

```powershell
git switch main
git pull --ff-only
git tag submission-v1
git push origin main --tags
```

Then send the repository link to the trainer. Only the last commit before the deadline is read, so do not push afterwards.

---

## 22. BMAD Q&A protocol

1. Open a fresh chat for each agent.
2. Type the skill name, for example `bmad-agent-analyst`.
3. Paste the exact prompt from the matching phase.
4. Answer the agent's questions in chat.
5. If the agent proposes a change to D-01, D-02 or D-03, stop and ask the learner before accepting it.
6. When the agent writes the file, verify:
   - the exact path
   - the BMAD agent line at the end
   - no angle-bracket placeholders
   - the corrected decisions
   - the existing IDs
7. Regenerate the Excel workbook.
8. Update `audit.md` and `aidlc-state.md`.
9. Move to the next phase.

### 22.1 If BMAD writes only to `_bmad-output/`

Copy the content into the exact `aidlc-docs/` path and keep the agent line. Do not leave the submission file missing.

### 22.2 If BMAD wants to rewrite from scratch

Tell it:

```text
Do not replace the file from scratch. Read the current file, keep its IDs and corrected decisions, ask questions, and update only what the answers change.
```

---

## 23. Stop conditions

Stop and ask before:

- Installing or removing a BMAD module.
- Changing repository visibility.
- Force-pushing or rewriting history.
- Deleting `docs/` or any tracked document before Phase 17.
- Committing a value that looks like a secret.
- Changing the SUBMISSION project value from `project-3`.
- Switching from SQL Server Compose to another database.
- Editing anything under `.aidlc/aidlc-rules/`.
- Starting U-01 before both gates are approved.
- Merging a branch that skips a failing test or a lint finding.

---

## 24. Definition of done

- All six graded behaviours work in Swagger with seed data.
- Every acceptance criterion and edge case has a named passing test.
- Unit, API and Playwright suites pass with `make test`.
- Coverage floors are met and lint is clean.
- Architecture and ERD match the migrations.
- 8 Markdown business documents and 8 Excel companions carry their agent lines.
- The design gate and unit gate are approved and recorded.
- README, SUBMISSION and OpenAPI are complete.
- The repository is public and tagged `submission-v1` before the deadline.

---

**Owner:** Fuad Hasan
**Prepared with:** AI-DLC and BMAD 7.2.1
