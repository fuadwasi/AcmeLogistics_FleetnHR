# Requirements Verification Questions

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Stage:** INCEPTION - Requirements Analysis
**Date:** 2026-12-11
**Status:** Answered

The learner's initial directive, the graded brief and the locked decisions in
`docs/project-3-scope-decisions.md` answer the questions below. Each answer is
recorded as a letter choice so the audit trail is complete. No question is left
blank and no answer is a placeholder.

## Question 1
What is the project type and the boundary of this delivery?

A) New greenfield system; this run delivers inception documents and design only, with the solution skeleton created after the design gate

B) Brownfield change to an existing application

C) New system with feature code written before the design gate

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 2
How should users sign in and how should credentials be stored?

A) Email and password through ASP.NET Core Identity with adaptive hashing, short-lived JWT access tokens, rotating refresh tokens, logout revocation and lockout after repeated failures

B) Single sign-on through an external identity provider

C) Passwordless email links only

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 3
How should client-company isolation be enforced?

A) Shared database and schema, TenantId on every owned row, tenant resolved from the token, EF Core global query filter plus SQL Server row-level security, and 404 for a foreign identifier

B) A separate database per client company

C) A separate schema per client company

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 4
What does "a user sees only their own records" mean?

A) A driver sees only their own trips and letters; company staff see only their own company; a record outside the caller's scope or company returns 404; platform administrators switch tenant only through an explicit audited operation

B) A driver may see other drivers in the same company; outsiders receive 403

C) Any authenticated user may read any record in the database

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 5
What does "expires today" mean for a licence, registration or insurance document?

A) The document is valid for the whole expiry date in Asia/Dhaka, through 23:59:59.999 +06:00, and is expired from 00:00 +06:00 on the next day; a missing or unparseable expiry, an expiry not after the issue date, or a future issue date is invalid and blocks, while a future expiry is valid

B) The document is expired from 00:00 +06:00 on the expiry date itself

C) The boundary is judged in UTC rather than Dhaka time

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 6
Which days are the weekend for working-day and deadline calculations?

A) Friday and Saturday, with dates and deadlines judged in Asia/Dhaka

B) Saturday and Sunday

C) No weekend; every calendar day is a working day

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 7
When does a letter rule fire for one subject, such as one insurance policy?

A) At an exact fire date computed as expiry date plus or minus the offset in Dhaka; it fires once when the fire date has arrived and no letter exists for that rule and subject reference; a missed day is caught up once on the next run; a fire date on Friday or Saturday is dispatched on the next working day

B) Every day inside a rolling window until a letter is sent

C) On a fixed calendar date shared by every subject

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 8
How long is the cool-down and what counts as "the same letter"?

A) 30 days by default, configurable per rule from 1 to 365; the same letter means the same driver, the same letter event and the same subject reference, regardless of rule lineage, template wording or rule version; a renewed document creates a new subject reference and may issue a letter immediately

B) 7 days, keyed only on the driver and the rule

C) 90 days, keyed only on the driver

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 9
How is a rule written, validated and kept from clashing with another rule?

A) A versioned data row with event, document type, direction, offset, template code, cool-down, recipients and a fixed driver-preferred language policy; every rule requires English and Bangla templates; a separate validation call returns every error at once; publishing re-validates, checks a per-language conflict key of tenant, event, document type, template code and language, refuses a clash with 409 naming the existing rule, and creates an immutable version

B) A rule is edited in place and the last save wins

C) Two rules may publish the same event, document type, template and language; duplicates are accepted

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 10
Which language is used for letters, names and search?

A) A letter uses the driver's preferred language and publishing requires an approved template in every language the rule promises; driver names are stored in Bangla and English; search matches either script and round-trips UTF-8

B) English only

C) Bangla only

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 11
How should the mobile API be versioned and protected against duplicate trips?

A) URL-segment versioning at /api/mobile/v1; every mobile write requires an Idempotency-Key; the server stores the key, request hash and response, replays the stored response for the same key and body, returns 409 for the same key with a different body, and returns 404 for an unknown version

B) Version through a request header only, with no idempotency key

C) Queue every request and de-duplicate asynchronously

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 12
How should failed letter email be handled?

A) Store the rendered letter and the outbox row in the same transaction, retry with exponential backoff at 1, 5, 15 and 60 minutes and then 6 hours, dead-letter after 5 attempts by default, show the last error, and allow a resend

B) Send once and drop a failure

C) Retry forever without a dead-letter state

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 13
What must a dry run do?

A) Use the same evaluation engine as the live path, accept a date range and optional driver or vehicle, return would-send, language, reason, template, fire date, suppression reason and lift date, report plain-language counts, and write no letter, outbox, suppression or delivery-attempt row

B) Create draft letters for review

C) Send a test email to the HR officer

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 14
How are templates stored and rendered?

A) Plain text in the database with code, language, version and approval status; placeholders use double braces and a per-event whitelist; rendering only substitutes looked-up values; unknown placeholders fail validation; a missing value fails the render; markup is preserved as text and encoded in HTML views; nothing is evaluated as code

B) Templates are Razor or JavaScript fragments executed at render time

C) Templates are stored as HTML and executed in the console

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 15
Which stack and database should the design target?

A) ASP.NET Core on .NET 10, Entity Framework Core, SQL Server 2022, Angular standalone components and Playwright, started locally through Docker Compose

B) ASP.NET Core with PostgreSQL

C) Node.js with MongoDB

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 16
What is the console scope for this release?

A) Ten routed screens: sign-in, users, vehicles, drivers, documents, dispatch, rules, dry run, letters and dashboard; no dispatch board, drag-and-drop, timeline, bulk assignment or export

B) A full dispatch board with drag-and-drop and a calendar

C) API only, with no console

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 17
What error, paging and time conventions must the API follow?

A) RFC 9457 problem details with a stable code and correlation id; 422 names the invalid fields; 401, 403, 404 and 409 are distinct; page and pageSize with a maximum of 100 plus sort and filter; timestamps stored in UTC and displayed in Dhaka; business dates as yyyy-MM-dd

B) Ad hoc error strings, no paging and local-time storage

C) Only 200 and 500 responses

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 18
What test and quality evidence is required?

A) A named test for every acceptance criterion and edge case, unit tests away from the database, API tests with good and bad input, Playwright UI tests, coverage of at least 80 percent for the API and 65 percent for the console, zero lint findings and one make test command

B) Unit tests only, with no API or UI tests

C) Manual testing only

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 19
What seed data should make the graded behaviours demonstrable at once?

A) Three client companies, users for every role, 80 vehicles, 110 drivers, documents on both sides of expiry in Dhaka, English and Bangla templates, and at least two rules

B) One company and a handful of records

C) An empty database requiring manual entry

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 20
May a fleet manager override an expiry block with a recorded reason?

A) No; the brief says an expired document blocks assignment and trip start, and every refusal is final in v1

B) Yes, with a reason and an audit entry

C) Yes, without a reason

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 21
What letter output is required in this release?

A) A rendered subject and body plus a print-friendly HTML view; no PDF generation

B) PDF with embedded Bangla fonts

C) Email body only, with no stored rendered copy

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 22
What audit evidence is required?

A) Append-only audit with tenant, actor, entity, action, before and after values, UTC instant and correlation id, written in the same transaction as the change, with no update or delete endpoint

B) Optional application logs only

C) A mutable history table

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 23
How should timestamps and business dates be handled?

A) Store every instant as UTC datetime2(3); return ISO 8601 UTC and a Dhaka display value at +06:00; use yyyy-MM-dd for business dates and judge all deadlines in Asia/Dhaka

B) Store local Dhaka time without an offset

C) Store Unix seconds only, with no display value

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 24
Should the data be purged or retained in this release?

A) Retain all fleet, letter and audit records; no purge endpoint; deactivate users instead of deleting them

B) Purge letters after 30 days

C) Hard-delete users and vehicles

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 25
Security Extensions: should security extension rules be enforced for this project?

A) Yes, enforce all SECURITY rules as blocking constraints

B) No, skip the full SECURITY baseline; the module's explicit security requirements remain hard constraints in the SRS

X) Other (please describe after [Answer]: tag below)

[Answer]: B

## Question 26
Resiliency Extensions: should the resiliency baseline be applied to this project?

A) Yes, apply the resiliency baseline as design-time guidance

B) No, skip the resiliency baseline; the outbox retry, idempotency and multi-instance dispatcher cover the graded reliability needs

X) Other (please describe after [Answer]: tag below)

[Answer]: B

## Question 27
Property-Based Testing Extension: should property-based testing rules be enforced?

A) Yes, enforce all PBT rules

B) Partial, for pure functions and serialization round-trips only

C) No, use named example-based tests for every rule and boundary

X) Other (please describe after [Answer]: tag below)

[Answer]: C

---

**Answer sources**

| Question group | Source |
|---|---|
| 1, 2, 4, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24 | Learner's initial directive and hard constraints |
| 5, 6, 7, 8, 9, 10, 11, 12, 13, 14 | Graded brief and locked decisions D-01 to D-14 |
| 3 | Brief item 03 and the high-level tenancy decision |
| 25, 26, 27 | Extension opt-in prompts; declined with reasons recorded in the state file |

BMAD agent: Mary
