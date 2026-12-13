# Personas

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Document:** Personas
**Version:** 1.0
**Date:** 2026-12-11
**Status:** Approved for design
**Owner:** Fuad Hasan, learner

The five personas below cover every role in the requirements. Each persona has a
goal, a pain, a key journey, a language need and a measure of success. The
personas are grounded in the brief: 80 trucks, 110 drivers, three client
companies, one depot, a police stop after an expired document, handwritten
letters, and duplicate trips on a weak network.

## PER-01 Rahim, Fleet Manager

| Attribute | Detail |
|---|---|
| Role | Fleet manager, Acme Logistics |
| Age and context | 41, twelve years in dispatch, works from the depot office and a tablet on the yard |
| Language | Bangla first; reads English operational labels |
| Technology | Desktop console, occasional tablet; comfortable with lists and forms |
| Goals | Put a safe truck on the road; see which documents expire this week; explain a refusal to a driver without guessing |
| Pains | Paper expiry files; a document date that is ambiguous; a system that blocks a truck that is still legal today; a refusal that only says "invalid" |
| Key journey | Sign in, open Dispatch, choose trip, driver and truck, read the eligibility result, create the assignment, or read the 409 and send the truck to the insurer |
| Language need | Document status and refusal reasons in plain Bangla and English; driver names in both scripts |
| Accessibility | Keyboard reachable forms, large hit targets, clear focus, no colour-only status |
| Success | No unsafe assignment leaves the depot; a refusal names the document, the expiry date and the checked time |

## PER-02 Nusrat, HR Officer

| Attribute | Detail |
|---|---|
| Role | HR officer, Acme Logistics |
| Age and context | 34, responsible for driver relations and warning letters; works from the head office |
| Language | Bangla and English, writes both |
| Technology | Desktop console; comfortable with a rule editor and a preview, not with code |
| Goals | Change a letter rule without a release; send the right letter once; write to a Bangla reader in Bangla; see what a rule will do before it does it |
| Pains | Handwritten letters that go out late; a letter sent twice; English-only letters for Bangla readers; no record of what was sent; a rule change that needs a developer |
| Key journey | Draft a rule, validate it, fix every error in one pass, publish a version, dry-run the next 30 days, read would-send and suppressed rows, follow delivery and resend a dead letter |
| Language need | Rule labels, validation messages and dry-run reasons in Bangla and English; Bangla letter templates with the same placeholders as English |
| Accessibility | Form labels, error summary linked to fields, readable contrast, keyboard-only rule editing |
| Success | One letter per episode, in the driver's language, with a visible delivery history and an auditable rule version |

## PER-03 Karim, Driver

| Attribute | Detail |
|---|---|
| Role | Driver, Acme Logistics |
| Age and context | 29, long-haul driver, smartphone on a weak network, often outdoors |
| Language | Bangla first; reads some English |
| Technology | Phone client supplied separately; one screen per task; intermittent signal |
| Goals | See today's truck and trip in one look; start and complete the trip without creating a duplicate; read a letter in Bangla |
| Pains | A retry that logs two trips; an English letter; too many screens; a spinner that never resolves; a warning he cannot read |
| Key journey | Open Today, see the assignment and document warnings, tap Start, lose signal, retry, see the same result, complete the trip once |
| Language need | Bangla names, warnings and letters; no transliteration; English available as a second language |
| Accessibility | Large text, high contrast, one primary action per screen, works on a slow connection |
| Success | One trip per start; the day screen loads in one call; the letter is in Bangla and readable |

## PER-04 Farhana, Company Administrator

| Attribute | Detail |
|---|---|
| Role | Company administrator for one client company |
| Age and context | 38, manages access for a client company's staff and drivers |
| Language | Bangla and English |
| Technology | Desktop console; comfortable with user lists and role changes |
| Goals | Give each person the right role; remove access on the day someone leaves; see who changed what |
| Pains | Shared logins; a departed user who still has access; no audit trail; a role change that needs a developer |
| Key journey | Sign in, open Users, create a user, set the role, deactivate a leaver, read the audit entry |
| Language need | User names and emails in either script; interface labels in Bangla and English |
| Accessibility | Table navigation, clear confirmation, no destructive action without a reason |
| Success | No shared logins; a deactivated user cannot sign in; every role change is attributable |

## PER-05 Arif, Platform Administrator

| Attribute | Detail |
|---|---|
| Role | Platform administrator for the Acme Logistics service |
| Age and context | 45, operates the platform for three client companies from a central desk |
| Language | English and Bangla |
| Technology | Desktop console, API health, logs and support tools |
| Goals | Onboard a company; support a user without seeing every company by default; prove that no data crossed; keep the service healthy |
| Pains | Accidental cross-company access; a support request that needs a tenant switch with no audit; an outage with no health signal; a secret in the wrong place |
| Key journey | Sign in, create a company, switch tenant explicitly for a support case, read the audit entry, check health and dead letters |
| Language need | Company names in either script; operational labels in English and Bangla |
| Accessibility | Explicit tenant switch with a confirmation and a visible banner; keyboard reachable |
| Success | Zero cross-company leakage; every tenant switch is audited; health and dead-letter counts are visible |

## Persona to story map

| Persona | Stories |
|---|---|
| PER-01 Rahim, Fleet Manager | US-06, US-07, US-08, US-09, US-10, US-11, US-25 |
| PER-02 Nusrat, HR Officer | US-16, US-17, US-18, US-19, US-20, US-21, US-22, US-25 |
| PER-03 Karim, Driver | US-03, US-12, US-13, US-14, US-15, US-18, US-25 |
| PER-04 Farhana, Company Administrator | US-01, US-02, US-03, US-05 |
| PER-05 Arif, Platform Administrator | US-04, US-05, US-23, US-24, US-26 |

## Cross-persona design implications

1. Every screen has a role-aware home and a role-based menu.
2. Bangla and English are equal in names, labels, letters and search.
3. Errors are written for the person who can act on them.
4. The console never recomputes a safety, conflict or cool-down decision.
5. A phone call is one screen; a console task is one clear action.
6. Accessibility is a requirement, not a polish step.

## Approval

| Gate | Approver | Date |
|---|---|---|
| Personas | Fuad Hasan, under the initial standing instruction to run inception | 2026-12-11 |

BMAD agent: Sally
