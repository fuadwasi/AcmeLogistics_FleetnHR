# High-Level Requirements: Bangladesh HR & Employee Management Platform

**Version:** 0.1 (high level, for review) **Stack:** ASP.NET Core (.NET 10) API, Angular front end, SQL Server **Legal reference:** the attached *Bangladesh RMG ERP, Employee Separation & Final Settlement* specification. Its legal values are treated as drafts until counsel verifies them.

---

## 1. Executive Summary

The platform is a multi-tenant HR system for Bangladeshi organisations, starting with a clean build. It covers employee records, user login, role-based access, HR letters, and an email queue. Separation and final settlement are a later phase, built on the same foundations.

Four principles drive every decision:

1. **Legal correctness over convenience.** No legal value is hard-coded. Every rule is configurable, versioned, and tied to its source.
2. **Auditability.** Every change to an employee, a rule, a letter, or a settlement is recorded with who, what, when, and why.
3. **Tenant isolation.** One company's data is never visible to another.
4. **Recoverability.** Deletes are soft, and no email or letter is lost.

Authentication is email and password for every user, admins and employees alike. SMS OTP is not used, which removes the cost of an SMS gateway.

---

## 2. Problem Statement

Bangladeshi factories and offices currently run HR through spreadsheets, paper letters, and manual calculations. The main problems are:

- **Legal exposure.** Separation payments, notice periods, and deductions are calculated by hand, and the rules differ between regular factories and EPZ factories. Errors lead to labour disputes.
- **No traceability.** It is hard to show who changed a salary, who approved a deduction, or when a warning was issued.
- **Lost or duplicated communication.** Letters and emails are sent by hand, sometimes twice, sometimes not at all, and sometimes only in English when the employee reads Bangla.
- **Unsafe reuse of records.** Deleted employees leave their email and phone numbers blocked, so new hires cannot register, or old credentials stay active.
- **Weak access control.** Shared logins and spreadsheets give too many people access to salary and personal data.

The platform solves these by providing one controlled, auditable system for employee lifecycle management.

---

## 3. Business Requirements (BRD)

### 3.1 Business objectives

| ID | Objective | Measure of success |
| --- | --- | --- |
| BO-01 | Centralise employee records for each client company | 100% of active employees exist in the system before payroll runs |
| BO-02 | Give each employee and manager secure, role-limited access | No shared logins; all access traceable to a named user |
| BO-03 | Generate HR letters in English and Bangla from controlled templates | Every letter has a template version and an audit record |
| BO-04 | Never lose an outgoing email | Every email is stored before sending and retried until sent or dead-lettered |
| BO-05 | Make legal rules changeable without a code release | HR can update a rule, see a dry run, and get approval; old settlements remain unchanged |
| BO-06 | Support separation and final settlement (later phase) | Each settlement shows the legal basis for every amount |

### 3.2 Stakeholders

| Stakeholder | Interest |
| --- | --- |
| Client company owner / management | Oversight, reporting, approvals |
| HR team | Day-to-day records, letters, rules |
| Accounts team | Settlement amounts, payment recording |
| Factory and department managers | Team-level views, leave and warning input |
| Employees | Own records, own letters, own settlement statement |
| Labour counsel / legal team | Rule approval, legal basis, audit evidence |
| Platform operator | Tenant onboarding, system health, security |

### 3.3 Business rules (high level)

- **BR-01** Each employee belongs to exactly one tenant (client company) and cannot be moved to another without an audited transfer.
- **BR-02** Employment dates, wage basis, and separation type are recorded and cannot be altered once a settlement is approved, except by a logged correction.
- **BR-03** Working days exclude Friday and Saturday, unless counsel confirms a different definition for a given rule.
- **BR-04** Dates and deadlines are judged in Asia/Dhaka time (UTC+6). Timestamps are stored in UTC.
- **BR-05** Regular factories and EPZ factories follow separate legal frameworks. A rule for one must never apply to the other.
- **BR-06** Any deduction from wages must have a legal basis, a source reference, and an approval record.
- **BR-07** Settlements use the rule version that was effective on the separation date, not the version in force at calculation time.

---

## 4. Product Requirements (PRD summary)

### 4.1 Product scope

**Phase 1 (foundation):** tenants, company setup, departments and designations, employee records, user accounts and login, roles and permissions, audit log, soft delete and restore, email queue and dispatch, basic dashboards.

**Phase 2 (letters and rules):** letter templates in English and Bangla, the warning-letter engine, configurable rules with dry run, cool-down control, letter history.

**Phase 3 (separation and settlement):** separation requests, notice management, service duration, final settlement calculation, gratuity and provident fund comparison, leave encashment, approvals, settlement statements, payment recording, deadline monitoring.

**Phase 4 (reports and extensions):** compliance reports, statutory deadline dashboards, fleet and driver module from Project 3 if required, and optional MFA via email OTP.

### 4.2 Out of scope (for now)

- SMS and mobile-number login
- Payroll processing (salary generation, tax, bank files). The platform reads wage data for settlement only.
- Biometric attendance devices
- Full employee self-service mobile app (responsive web is in scope)

---

## 5. Software Requirements (SRS summary)

### 5.1 Users and authentication

**Login method:** email and password for all users. Admins and employees use the same flow.

| ID | Requirement |
| --- | --- |
| AU-01 | Passwords are hashed with a modern algorithm (Argon2id or ASP.NET Core Identity's PBKDF2 defaults). Plain-text storage is forbidden. |
| AU-02 | Password policy is configurable per tenant (minimum length, complexity, history, expiry). Defaults must meet current OWASP guidance. |
| AU-03 | Account lockout after a configurable number of failed attempts, with a configurable lock duration. Lockouts are audited. |
| AU-04 | Sessions use short-lived access tokens with refresh tokens. Refresh tokens can be revoked. |
| AU-05 | Password reset uses a time-limited link sent through the email queue. The link is single-use. |
| AU-06 | MFA is designed in but not enabled at launch. The design uses email OTP as the second factor when enabled. |
| AU-07 | Each user account is linked to exactly one employee record, or to a non-employee admin role with no employee record. |
| AU-08 | Credentials are disabled immediately when an employee is separated, blocked, or soft-deleted. |
| AU-09 | Admins can manually block any user. Blocks are reasons-coded and audited. |
| AU-10 | Email must be unique within a tenant. Phone number is recorded and must be unique within a tenant, though it is not used for login. |

### 5.2 Tenants and company setup

| ID | Requirement |
| --- | --- |
| TN-01 | A tenant is a client company. Each tenant has its own employees, departments, rules, templates, letters, and audit trail. |
| TN-02 | Each tenant is marked as regular factory, EPZ factory, or office. This drives which legal rules apply. |
| TN-03 | A platform super-admin can create tenants. Tenant admins cannot see other tenants or create them. |
| TN-04 | Tenant settings include time zone (default Asia/Dhaka), working-day pattern, default language, and email sender identity. |

### 5.3 Employee management

| ID | Requirement |
| --- | --- |
| EM-01 | HR can create, update, and view employee records within their tenant. |
| EM-02 | Each employee record holds: employee code (unique per tenant), full name in English and Bangla, email, phone, date of birth, joining date, department, designation, employment type, wage basis, and reporting manager. |
| EM-03 | Employment type is one of the legally defined categories: permanent, temporary, probationary, apprentice, or other categories defined by the tenant. |
| EM-04 | Classification as a statutory worker is recorded separately from job title, with the basis for that classification (see spec section 2.2). |
| EM-05 | Employment history is kept: promotions, transfers, wage changes, with effective dates. Past records are never overwritten. |
| EM-06 | Personal and sensitive fields (national ID, bank details, medical notes) are encrypted at rest and visible only to roles with a need to know. |
| EM-07 | Bulk import from CSV or Excel is supported, with validation and a row-level error report. Imports are audited. |
| EM-08 | Employees can view their own record and update only permitted fields (for example, phone and address), with changes approved by HR. |
| EM-09 | Employee codes and names support Bangla characters for search, display, and printing. |

### 5.4 Departments, designations, and structure

| ID | Requirement |
| --- | --- |
| OR-01 | Departments and designations are managed per tenant, with effective dates. |
| OR-02 | Reporting lines are recorded. A manager's view covers their direct and indirect reports only. |
| OR-03 | Departments can be deactivated but not deleted if they hold history. |

### 5.5 Soft delete and restore

This is a required design decision. Hard deletes are not used for employee data.

**Strategy.** When an employee is soft-deleted:

1. Their status is set to deleted, and the deletion timestamp, actor, and reason are recorded.
2. Their login email and phone are rewritten so that the original values can be reused by a new employee.
3. The original values are kept in a restricted archive table, encrypted, and linked to the employee record.

**Rewrite format (example):**

- Email: `deleted_20261210_<original-local-part>@<original-domain>`
- Phone: `deleted_20261210_<original-number>` (stored in a column that is not used for login or SMS)

The date uses Dhaka time. A counter is appended if the same value is deleted twice on the same day.

**Restoration.**

- Restore is available to tenant admins with a reason.
- Restore checks that the original email and phone are still free. If they are taken, restore is blocked and the admin must provide replacements.
- Restore re-enables the account only if the employee is not separated.
- Every restore is audited with the before and after values.

**Retention.** Deleted employee records are kept for the period set by the legal retention rule (see section 14). Purging is a separate, approved, audited action that only the platform operator can run.

### 5.6 Email queue and notifications

The system never sends email directly from a business action.

**Flow:**

1. A business action (for example, a password reset or a warning letter) creates an outbox record.
2. The outbox record holds the full message: tenant, sender, recipient, CC and BCC, subject, rendered body, template and version used, related entity, and attempt count.
3. A background worker picks up pending messages and sends them through the configured SMTP or provider.
4. On failure, the message is retried with increasing delays, up to a configurable limit.
5. After the limit, the message is moved to dead-letter status. Admins are notified and can retry or cancel it.
6. Every attempt and its result is logged.

| ID | Requirement |
| --- | --- |
| EQ-01 | The outbox is stored in SQL Server, in the same transaction as the business action where possible. |
| EQ-02 | Sender and recipient information are stored in the outbox, so a message can be resent without rebuilding it. |
| EQ-03 | Retry schedule and maximum attempts are configurable. |
| EQ-04 | Dead-lettered messages are visible to HR and tenant admins, with the last error. |
| EQ-05 | The rendered body is stored, so a later template change does not alter a past email. |
| EQ-06 | Sensitive content in emails is minimised. Salary figures are not sent by email; a link to the secured statement is sent instead. |
| EQ-07 | Email addresses in logs are masked. |

### 5.7 Letters and notices

Letter types: warning, disciplinary, licence expiry, insurance expiry (for fleet staff), separation, and settlement.

| ID | Requirement |
| --- | --- |
| LT-01 | Templates are stored in the database, with versions, language (English or Bangla), and approval status. |
| LT-02 | A template is plain text with placeholders such as `{{EmployeeName}}`, `{{LawSection}}`, `{{LawSubSection}}`, `{{ViolationDescription}}`. |
| LT-03 | Templates never execute code. Placeholders are replaced by a strict, whitelisted renderer. Unknown placeholders fail the render. |
| LT-04 | Each letter stores the template version, the data used, the rendered output, and the actor who generated it. |
| LT-05 | Letters are generated as PDF in the employee's preferred language, with a fixed layout. Bangla text uses an embedded Unicode font. |
| LT-06 | Letters are sent through the email queue, and the sent status is tracked. |
| LT-07 | Letters are never edited after issue. A correction creates a new letter that references the original. |
| LT-08 | Labour-law references are attached to each letter as structured data, not typed freehand. |

### 5.8 Warning-letter engine and rules

This is the configurable rule engine from the Project 3 brief, extended to HR use.

| ID | Requirement |
| --- | --- |
| RL-01 | HR defines rules as data: trigger, condition, letter template, cool-down period, and recipients. |
| RL-02 | A rule can only be published after validation and approval by an authorised approver. |
| RL-03 | Rules are versioned. A published rule is never changed in place; a new version is created. |
| RL-04 | Rules are validated for conflicts (two rules that fire for the same event and send the same letter). Conflicts are reported before publish. |
| RL-05 | A cool-down period prevents the same letter from going to the same employee again within a set time. The cool-down is configurable per rule. |
| RL-06 | "Same letter" means same employee, same rule, and same violation or expiry reference. This is the default; a rule can override it. |
| RL-07 | A dry run shows, for a chosen date range or employee set, which letters would be sent, to whom, in which language, and why. It sends nothing and writes no letter records. |
| RL-08 | The dry-run output is readable by non-technical HR staff, with plain-language reasons. |
| RL-09 | Every rule change, publish, and disable is audited. |

### 5.9 Legal rule engine

This engine holds all statutory values used by letters, notices, and settlements. It is the core of the compliance requirement.

Each legal rule record includes the fields listed in section 3.2 of the separation spec: rule code, jurisdiction, employee category, employment type, separation type, act and section, source reference, enactment date, effective-from and effective-to dates, calculation method, parameters, eligibility conditions, required evidence, approval status, reviewer, and approval timestamp.

| ID | Requirement |
| --- | --- |
| LG-01 | No legal value is hard-coded. Notice periods, leave rates, gratuity bands, and deadlines all come from rule records. |
| LG-02 | Rules are resolved by jurisdiction first. Regular factory rules and EPZ rules are never mixed. |
| LG-03 | A settlement stores the rule versions used. Future rule changes do not alter it. |
| LG-04 | A new legal change creates a new version with an effective-from date. Overlaps are blocked. |
| LG-05 | Rules are seeded from the attached specification and marked "unverified" until counsel approves them. |
| LG-06 | Where the law is ambiguous, the system stores the open question with the rule and requires a human decision before the rule is used. |
| LG-07 | Rule changes require two approvers: an HR owner and a legal reviewer. |

---

## 6. Separation Management (phase 3)

Separation types from the spec: resignation (with notice, partial notice, or without notice), employer termination with notice or with pay in lieu, dismissal after disciplinary proceedings, discharge, retrenchment, retirement, death in service, contract expiry, and mutual separation.

| ID | Requirement |
| --- | --- |
| SP-01 | A separation request is created by the employee or HR, with type, reason, and proposed last working day. |
| SP-02 | Notice requirements are resolved from the legal rule engine using jurisdiction, employee category, and separation type. |
| SP-03 | Notice served, notice shortfall, and approved waivers are recorded. |
| SP-04 | Clearance is tracked per department (assets returned, handover done, dues cleared). |
| SP-05 | The separation moves through approvals before the employee's access is disabled. Access is disabled on the approved last working day, or immediately on dismissal or death. |
| SP-06 | A separation letter and a resignation acceptance email are generated from templates and sent through the queue. |

---

## 7. Settlement Management (phase 3)

| ID | Requirement |
| --- | --- |
| ST-01 | Settlement is calculated automatically from the legal rules, the employee's wage basis, service duration, and leave balance. |
| ST-02 | Every line item in a settlement has a legal basis, a source rule code, and a calculation trace. |
| ST-03 | Deductions are allowed only when the rule permits them. Each deduction shows its legal basis and whether it is disputed. |
| ST-04 | Settlements need HR, Accounts, and authorised management approval, in that order. Each approval is recorded. |
| ST-05 | An approved settlement is locked. Corrections create a new settlement version. |
| ST-06 | Payments are recorded against the settlement, with method, date, and reference. |
| ST-07 | The system monitors statutory payment deadlines and warns before they pass. The deadline rule is a legal rule record. |
| ST-08 | Gratuity and provident fund figures are shown with the comparison basis. The system does not choose the higher figure silently; the rule decides and the trace shows why. |
| ST-09 | Settlement statements are available to the employee after approval, through the secured portal, in English and Bangla. |

The formulas themselves are not part of this summary. They are defined by counsel and stored as rule records, following section 6 of the spec.

---

## 8. Multi-Tenant Architecture

**Model.** Shared database, shared schema, with a `TenantId` on every tenant-owned table. Tenant context is resolved from the authenticated user, never from a request parameter alone.

**Why this model.** It suits a platform with many small-to-medium tenants, lowers operating cost, and keeps migrations simple. Tenants with stricter needs can be moved to a dedicated database later through the same tenant-resolution layer.

**Isolation controls.**

| Layer | Control |
| --- | --- |
| Data access | EF Core global query filters on `TenantId`. Queries that bypass the filter are reviewed and logged. |
| Database | SQL Server row-level security as a second layer, enabled from phase 1. |
| API | Tenant is taken from the token. Any ID from another tenant returns 404, not 403, so existence is not revealed. |
| Background jobs | Every job carries its tenant context and runs under it. |
| Files | Storage paths include the tenant ID. Access checks tenant before serving a file. |
| Audit | Each audit row carries the tenant. Cross-tenant audit access is only for the platform operator. |
| Testing | Automated tests attempt cross-tenant reads and writes on every endpoint. |

---

## 9. Authorisation Design

- Authentication: ASP.NET Core Identity for user storage and password hashing, with JWT bearer tokens.
- Authorisation: policy-based, combining role, tenant, and resource ownership (for example, a manager can see employees in their reporting line only).
- Permissions are data-driven: a permission table maps roles to actions, managed by tenant admins within limits set by the platform.
- Every route is checked on the server. The front end hides actions for convenience only.
- Denied access returns 403 for authenticated users without permission, and 404 for records outside the user's tenant or scope.

---

## 10. Audit Architecture

- Audit is written by an interceptor on the data layer and by explicit calls for business events (approvals, logins).
- Audit writes happen in the same transaction as the change, so a change without an audit record cannot be committed.
- Audit storage is append-only, with database permissions that deny update and delete.
- An audit query API supports filtering by entity, actor, date range, and action.

---

## 11. Email Queue Architecture

Components:

- **Outbox table:** stores each message with its full content and status.
- **Dispatch service:** an ASP.NET Core hosted background service that polls the outbox, locks a batch, and sends.
- **Sender adapter:** SMTP or a mail provider, behind an interface, so the provider can change without touching business code.
- **Retry policy:** exponential backoff with jitter, configurable maximum attempts.
- **Dead-letter handling:** after the maximum, status changes to dead-letter, and an alert is created.
- **Monitoring:** counts of pending, sent, failed, and dead-lettered messages on the dashboard.

Message statuses: pending, sending, sent, failed (will retry), dead-lettered, cancelled.

The dispatch service is designed to run as multiple instances safely, using row locks on claimed messages.

---

## 12. Notification Architecture

- Notifications are created as events inside the system (for example, "approval pending", "letter issued", "password changed").
- Each event maps to one or more channels. At launch, the only channels are in-app notifications and email.
- In-app notifications are stored and shown in the Angular app with unread counts.
- Email notifications go through the email queue (section 11).
- Users can choose which non-critical notifications they receive. Security and legal notices cannot be turned off.

---

## 13. Background Jobs

| Job | Purpose | Frequency |
| --- | --- | --- |
| Email dispatch | Send queued emails and handle retries | Every 30 seconds |
| Rule evaluation | Evaluate warning and expiry rules | Daily, Dhaka time |
| Deadline monitor | Warn before statutory payment deadlines | Daily |
| Session cleanup | Remove expired refresh tokens | Daily |
| Soft-delete retention | Flag records past retention for review | Monthly |
| Backup verification | Check backup integrity | Weekly |

Jobs run with tenant context, are idempotent, and log start, end, and failures.

---

## 14. Data Retention

Retention periods are not decided here. They are configured as legal rules, because the period depends on the statute and on company policy. Until counsel confirms them, the default is to retain all employee and settlement records and to block purges.

Retention applies to employee records, letters, settlements, audit records, and email outbox content. Email bodies may be stored in a shorter retention window than the audit record, once the retention rule is set.

---

## 15. Performance and Security Summary

- Index plan for tenant, employee code, email, and status columns.
- Paging on all list endpoints, with a maximum page size.
- Rate limiting on login, password reset, and email-triggering endpoints.
- Security headers on the Angular app and API.
- Penetration test before go-live and after major releases.
- Dependencies scanned for known vulnerabilities in CI.

---

## 16. Testing Requirements

| Level | Scope |
| --- | --- |
| Unit | Every legal rule calculation, every business rule, every placeholder in the template renderer, rule conflict detection, cool-down logic |
| Integration | Database access with tenant filters, outbox dispatch with a fake provider, audit writes with transactions |
| API | Each endpoint with valid input (expected status), invalid input (422), unauthenticated (401), unauthorised (403), other tenant (404) |
| Security | Cross-tenant attempts on every endpoint, injection and template abuse tests, lockout tests |
| UI | Core flows in a real browser: login, create employee, delete and restore, issue letter, dry run a rule |
| Legal | Each legal rule tested against worked examples supplied by counsel |
| Regression | Full suite runs on every push |

**Test naming.** Every acceptance criterion and edge case has at least one test named after it.

---

## 17. Acceptance Criteria (high level)

**Phase 1**

- A user can log in with email and password, is locked out after the configured number of failures, and can reset the password through an emailed link.
- A tenant admin can create users, assign roles, and block a user with a reason.
- An HR officer can create an employee with all required fields, including Bangla name.
- A soft-deleted employee's email and phone are rewritten, and a new employee can use the original values.
- A restored employee cannot be restored if their original identifiers are now taken.
- A user from tenant A receives 404 for every record of tenant B.
- An email is stored before it is sent, is retried after a simulated failure, and moves to dead-letter after the configured maximum.
- Every change to an employee record appears in the audit log with before and after values.

**Phase 2**

- A template in Bangla and English renders the same placeholders correctly.
- A template containing script-like content is stored and rendered as plain text, never executed.
- A rule cannot be published with a conflict, and cannot be published without approval.
- A dry run lists the letters that would be sent without sending or recording any.
- A cool-down prevents a second identical letter within the configured period.

**Phase 3**

- Notice and settlement values are taken from the rule version effective on the separation date.
- An approved settlement cannot be edited; a correction creates a new version.
- Each deduction shows its legal basis and approval record.
- A regular-factory employee never receives EPZ rule values, and the reverse.

---

## 18. Open Items and Decisions

These are decisions taken for this draft, to be confirmed.

| # | Topic | Draft decision | Reason |
| --- | --- | --- | --- |
| D-01 | Login for all users | Email and password | Avoids SMS cost, as instructed |
| D-02 | Phone uniqueness | Unique per tenant, not used for login | Your original requirement, kept for contact and records |
| D-03 | Tenant model | Shared database with row-level security | Lower cost, simpler operations |
| D-04 | Email outbox | In SQL Server, with full content | Survives restarts; can resend without rebuilding |
| D-05 | Soft-delete rewrite | Date-prefixed identifiers with encrypted original | Frees identifiers for reuse, keeps recovery possible |
| D-06 | Cool-down period | Configurable per rule, default 30 days | Placeholder; counsel and HR to confirm |
| D-07 | Same-letter definition | Employee, rule, and violation or expiry reference | Prevents duplicates while allowing genuine repeat offences |
| D-08 | Working days | Friday and Saturday off | Your instruction; counsel to confirm for legal deadlines |
| D-09 | Legal values | Seeded from the spec, unverified until approved | You asked not to verify now; production requires counsel |
| D-10 | Rule approval | Two approvers (HR owner and legal reviewer) | Protects against single-person error |
| D-11 | Separation module | Phase 3 | Included as you indicated, after the foundation |
| D-12 | Fleet and driver module | Phase 4, from Project 3 | Not part of the first build |
| D-13 | MFA | Designed, disabled at launch | Email OTP later, at no SMS cost |

**Questions still open for counsel or HR** (do not block Phase 1):

1. The retention period for employee, settlement, and audit records.
2. Whether the cool-down default of 30 days is acceptable for warning letters.
3. The statutory definition of working days for deadline calculations.
4. Whether employees in managerial or supervisory roles fall under statutory worker coverage.
5. The EPZ rule set for each separation type, including the approved source references.

---

## 19. Development Roadmap

| Phase | Focus | Key outputs |
| --- | --- | --- |
| 0 | Setup | Repository, Clean Architecture skeleton, Angular shell, CI, SQL Server, secrets handling |
| 1 | Foundation | Tenants, auth, users and roles, employee management, soft delete and restore, audit, email outbox and dispatch, basic dashboards |
| 2 | Letters and rules | Templates (EN and BN), PDF generation, rule engine, versioning, dry run, cool-down, conflict detection |
| 3 | Separation and settlement | Separation workflow, notice engine, settlement calculation, approvals, documents, payment tracking, deadline monitor |
| 4 | Reporting and extensions | Reports, fleet and driver module (Project 3), optional MFA |

Each phase ends with a review of the legal rules affected, a security check, and a test run.

---

## 20. Next Steps

1. Confirm the draft decisions in section 18, or mark which ones to change.
2. Confirm whether the fleet and driver module is in this build or Phase 4.
3. Identify the person or team who will approve legal rules for the first tenant.
4. Once confirmed, I can produce the phase 1 user stories with acceptance criteria, and the first API and database outline.
