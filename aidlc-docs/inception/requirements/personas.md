# Personas

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Document:** Personas
**Version:** 1.1
**Date:** 2026-12-13
**Status:** Approved for design
**Owner:** Fuad Hasan, learner

The five personas below cover every role in the requirements. Each persona has a
goal, a pain, a key journey, a language need and a measure of success. The
personas are grounded in the brief: 80 trucks, 110 drivers, three client
companies, one depot, a police stop after an expired document, handwritten
letters, and duplicate trips on a weak network.

## Corrected decisions

These three decisions change what a persona sees or does. The affected personas
carry a Decision touchpoint row; Farhana and Arif are unchanged by them.

| ID | Decision | Persona effect |
|---|---|---|
| D-01 | A future expiry is valid. Invalid means a missing or unparseable expiry, an expiry not after the issue date, or a future issue date. | Rahim sees a truck with a future expiry stay assignable, and a refusal that names the exact invalid case rather than the word "invalid". |
| D-02 | Every letter is available in English and Bangla. A Bangla reader is never sent an English-only letter. | Nusrat cannot publish without both languages, and Karim always receives his letter in Bangla, with English available if he prefers it. |
| D-03 | A renewed document can produce a new letter. A re-record of the same document does not. | Nusrat can issue a fresh letter on a genuine renewal without a duplicate storm, and Karim does not receive the same episode twice. |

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
| Decision touchpoint | D-01. A future expiry is valid and never blocks. Invalid means a missing or unparseable expiry, an expiry not after the issue date, or a future issue date. The refusal names the case and the checked instant. Failure state: a blocked truck shows the document, the case and the next action, never a generic "invalid". |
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
| Decision touchpoint | D-02 and D-03. Every letter is available in English and Bangla, and a Bangla reader is never sent an English-only letter, so both templates must be approved before publish. A renewed document can produce a new letter; a re-record of the same document does not. Failure state: publish is refused when either language is missing; a suppressed letter shows its reason and lift date. |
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
| Accessibility | Large text, high contrast, one primary action per screen, 44 pixel targets, works on a slow connection |
| Decision touchpoint | D-02 and D-03. His letter arrives in Bangla, with English available if he prefers it, and a Bangla reader is never sent an English-only letter. A renewal may bring a new letter, while a re-record of the same document does not repeat it. Failure state: a rule missing its Bangla template cannot publish, so he never receives an English-only letter. |
| Success | One trip per start; the day screen loads in one call; the letter is in Bangla and readable |

## PER-04 Farhana, Company Administrator

| Attribute | Detail |
|---|---|
| Role | Company administrator for one client company |
| Age and context | 38, manages access for a client company's staff and drivers |
| Language | Bangla and English |
| Technology | Desktop console; comfortable with user lists and role changes |
| Goals | Give each person the right role; remove access on the day someone leaves; keep at least one active company administrator; see who changed what |
| Pains | Shared logins; a departed user who still has access; no audit trail; a role change that needs a developer; a company that locks itself out of administration |
| Key journey | Sign in, open Users, create a user, set the role, deactivate a leaver, reactivate a returning user, read the audit entry. Attempt self-deactivation and see 409 `SELF_DEACTIVATION_FORBIDDEN`; attempt to deactivate the last active company administrator and see 409 `LAST_COMPANY_ADMIN` |
| Language need | User names and emails in either script; interface labels in Bangla and English |
| Accessibility | Table navigation, clear confirmation, no destructive action without a reason, guard refusals announced and linked to the action |
| Success | No shared logins; a deactivated user cannot sign in; the company never loses its last administrator; every role change is attributable |

## PER-05 Arif, Platform Administrator

| Attribute | Detail |
|---|---|
| Role | Platform administrator for the Acme Logistics service |
| Age and context | 45, operates the platform for three client companies from a central desk |
| Language | English and Bangla |
| Technology | Desktop console, Swagger, API health, logs and support tools |
| Goals | Onboard a company; support a user without seeing every company by default; prove that no data crossed; keep the service healthy |
| Pains | Accidental cross-company access; a support request that needs a tenant switch with no audit; an outage with no health signal; a secret in the wrong place |
| Key journey | Sign in, land on Dashboard, create a company through Swagger or the API, switch tenant explicitly for a support case, read the audit entry, check health and dead letters |
| Language need | Company names in either script; operational labels in English and Bangla |
| Accessibility | Explicit tenant switch with a confirmation and a visible banner; keyboard reachable |
| Success | Zero cross-company leakage; every tenant switch is audited; health and dead-letter counts are visible |

## Language contract

| Persona | Primary language | Interface labels | Letters | Search | Fallback rule |
|---|---|---|---|---|---|
| Rahim | Bangla first; reads English labels | Bangla and English labels; Bangla first at the depot | Reads refusal reasons in both languages; letters are not his | Driver and vehicle names in either script | No silent fallback; show both scripts; never transliterate |
| Nusrat | Bangla and English; writes both | Bilingual labels and validation messages | Approves both language templates; the letter is sent in the driver's preferred language | Either script | A missing language blocks publish; no English-only letter to a Bangla reader |
| Karim | Bangla first; reads some English | Bangla labels; English available | Bangla by default; English available if he prefers it | Own letters and warnings only | No transliteration; never an English-only letter when Bangla is preferred |
| Farhana | Bangla and English | Bilingual labels | Reads company letters in the driver's language, with English available | User names in either script | No silent fallback; show both scripts |
| Arif | English and Bangla | Bilingual labels; English first for operations | Reads letters only inside a switched tenant, in the driver's language with English available | Company names in either script | Tenant switch required; no silent fallback |

## Accessibility baseline

| Requirement | Baseline |
|---|---|
| Standard | WCAG 2.1 AA for all ten console screens and the driver surfaces |
| Zoom | 200 percent zoom without loss of content or function; no horizontal scroll for forms, cards and dialogs; data tables may scroll |
| Keyboard | Logical order, no keyboard trap, every action reachable |
| Focus | Visible focus indicator, at least 3 to 1 against adjacent colours |
| Contrast | 4.5 to 1 for body text; 3 to 1 for large text and UI boundaries |
| Targets | 44 by 44 CSS pixels for primary actions and row controls |
| Language | `lang="bn"` and `lang="en"` on language spans so a screen reader switches voice |
| Errors | A linked error summary; each error names the field and the fix |
| Motion | Respect `prefers-reduced-motion`; no essential animation |
| Status | Never colour alone; text or icon with the status |
| Mobile | One primary action per screen; large text; high contrast; works on a slow connection |

## Persona to story map

| Persona | Stories |
|---|---|
| PER-01 Rahim, Fleet Manager | US-06, US-07, US-08, US-09, US-10, US-11, US-25, US-27, US-32, US-33, US-34 |
| PER-02 Nusrat, HR Officer | US-16, US-17, US-18, US-19, US-20, US-21, US-22, US-25, US-27, US-33, US-34 |
| PER-03 Karim, Driver | US-03, US-12, US-13, US-14, US-15, US-18, US-25, US-27 |
| PER-04 Farhana, Company Administrator | US-01, US-02, US-03, US-05, US-25, US-27, US-28, US-29, US-31 |
| PER-05 Arif, Platform Administrator | US-04, US-05, US-23, US-24, US-25, US-26, US-27, US-30 |

## Cross-persona design implications

1. Every screen has a role-aware home and a role-based menu.
2. Bangla and English are equal in names, labels, letters and search.
3. Errors are written for the person who can act on them.
4. The console never recomputes a safety, conflict or cool-down decision.
5. A phone call is one screen; a console task is one clear action.
6. Accessibility is a requirement, not a polish step.
7. A refusal names the exact invalid case, never the word "invalid".
8. Every letter ships in both languages; the driver's preference picks the sent
   copy; there is no silent fallback and no transliteration.
9. A renewal is a new episode; a re-record of the same document is not.

## Revision note

**2026-12-13.** Version 1.1 records the corrected decisions where they change a
persona, adds the shared language and accessibility baselines, moves company
creation out of Arif's console journey, adds Farhana's two guard moments and
extends the story map. No persona ID changed.

## Approval

| Gate | Approver | Date |
|---|---|---|
| Personas | Fuad Hasan, under the initial standing instruction to run inception | 2026-12-11 |
| Decision correction | Fuad Hasan, requested on his behalf | 2026-12-13 |

BMAD agent: Sally
