# Database ERD

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Document:** Entity relationship diagram and schema contract
**Version:** 1.1
**Date:** 2026-12-13
**Status:** Approved for design
**Owner:** Fuad Hasan, learner

The ERD is the schema truth. The first migration and every later migration must
match this document table by table. A mismatch is a defect and blocks the design
gate.

## 1. ERD

```mermaid
erDiagram
    TENANT {
        uniqueidentifier Id PK
        nvarchar Code UK
        nvarchar Name
        nvarchar DefaultLanguage
        datetime2 CreatedAtUtc
    }
    USER {
        uniqueidentifier Id PK
        uniqueidentifier TenantId FK
        nvarchar Email
        nvarchar PasswordHash
        nvarchar Role
        bit IsActive
        datetime2 CreatedAtUtc
    }
    REFRESH_TOKEN {
        uniqueidentifier Id PK
        uniqueidentifier TenantId FK
        uniqueidentifier UserId FK
        nvarchar TokenHash
        datetime2 ExpiresAtUtc
        datetime2 RevokedAtUtc
    }
    DRIVER {
        uniqueidentifier Id PK
        uniqueidentifier TenantId FK
        nvarchar Code
        nvarchar NameEn
        nvarchar NameBn
        nvarchar Phone
        nvarchar Email
        nvarchar LicenceNumber
        nvarchar PreferredLanguage
        bit IsActive
        rowversion RowVersion
    }
    VEHICLE {
        uniqueidentifier Id PK
        uniqueidentifier TenantId FK
        nvarchar Registration
        nvarchar Make
        nvarchar Model
        int Year
        bit IsActive
        rowversion RowVersion
    }
    DOCUMENT {
        uniqueidentifier Id PK
        uniqueidentifier TenantId FK
        uniqueidentifier DriverId FK
        uniqueidentifier VehicleId FK
        nvarchar DocumentType
        nvarchar Number
        date IssueDate
        date ExpiryDate
        bit IsActive
        uniqueidentifier SupersededById FK
        datetime2 CreatedAtUtc
    }
    TRIP {
        uniqueidentifier Id PK
        uniqueidentifier TenantId FK
        nvarchar Reference
        nvarchar Status
        datetime2 PlannedStartUtc
        datetime2 PlannedEndUtc
        datetime2 StartedAtUtc
        datetime2 CompletedAtUtc
        rowversion RowVersion
    }
    ASSIGNMENT {
        uniqueidentifier Id PK
        uniqueidentifier TenantId FK
        uniqueidentifier TripId FK
        uniqueidentifier DriverId FK
        uniqueidentifier VehicleId FK
        datetime2 CheckedAtUtc
        nvarchar EligibilitySnapshot
        nvarchar Status
        datetime2 CreatedAtUtc
        datetime2 CancelledAtUtc
    }
    LETTER_TEMPLATE {
        uniqueidentifier Id PK
        uniqueidentifier TenantId FK
        nvarchar Code
        nvarchar Language
        int Version
        nvarchar SubjectTemplate
        nvarchar BodyTemplate
        bit IsApproved
        uniqueidentifier ApprovedByUserId FK
        datetime2 ApprovedAtUtc
    }
    LETTER_RULE {
        uniqueidentifier Id PK
        uniqueidentifier TenantId FK
        uniqueidentifier RuleKey
        int Version
        nvarchar Name
        nvarchar EventType
        nvarchar DocumentType
        nvarchar Direction
        int OffsetDays
        int CoolDownDays
        nvarchar TemplateCode
        nvarchar LanguagePolicy
        nvarchar RecipientRoles
        nvarchar Status
        uniqueidentifier CreatedByUserId FK
        datetime2 PublishedAtUtc
        datetime2 DisabledAtUtc
        nvarchar DisableReason
    }
    LETTER_RULE_CONFLICT_KEY {
        uniqueidentifier Id PK
        uniqueidentifier TenantId FK
        uniqueidentifier RuleId FK
        nvarchar EventType
        nvarchar DocumentType
        nvarchar TemplateCode
        nvarchar Language
        bit IsActive
    }
    LETTER {
        uniqueidentifier Id PK
        uniqueidentifier TenantId FK
        uniqueidentifier DriverId FK
        uniqueidentifier RuleId FK
        uniqueidentifier RuleKey
        nvarchar EventType
        nvarchar SubjectReference
        nvarchar Language
        nvarchar Subject
        nvarchar Body
        nvarchar Status
        datetime2 IssuedAtUtc
        uniqueidentifier CreatedByUserId FK
    }
    LETTER_SUPPRESSION {
        uniqueidentifier Id PK
        uniqueidentifier TenantId FK
        uniqueidentifier DriverId FK
        uniqueidentifier RuleId FK
        uniqueidentifier RuleKey
        nvarchar EventType
        nvarchar SubjectReference
        nvarchar Reason
        date LiftDate
        datetime2 EvaluatedAtUtc
    }
    OUTBOX_MESSAGE {
        uniqueidentifier Id PK
        uniqueidentifier TenantId FK
        uniqueidentifier LetterId FK
        nvarchar RecipientRole
        nvarchar RecipientEmail
        nvarchar Subject
        nvarchar Body
        nvarchar Status
        int Attempts
        datetime2 NextAttemptUtc
        nvarchar LastError
        datetime2 SentAtUtc
        rowversion RowVersion
    }
    IDEMPOTENCY_RECORD {
        uniqueidentifier Id PK
        uniqueidentifier TenantId FK
        uniqueidentifier ActorId FK
        nvarchar Key
        nvarchar RequestHash
        nvarchar Method
        nvarchar Path
        int ResponseStatus
        nvarchar ResponseBody
        datetime2 CreatedAtUtc
        datetime2 ExpiresAtUtc
    }
    AUDIT_ENTRY {
        uniqueidentifier Id PK
        uniqueidentifier TenantId FK
        uniqueidentifier ActorId FK
        nvarchar Entity
        uniqueidentifier EntityId
        nvarchar Action
        nvarchar BeforeValue
        nvarchar AfterValue
        nvarchar CorrelationId
        datetime2 OccurredUtc
    }

    TENANT ||--o{ USER : "owns"
    USER ||--o{ REFRESH_TOKEN : "has"
    TENANT ||--o{ DRIVER : "owns"
    TENANT ||--o{ VEHICLE : "owns"
    DRIVER ||--o{ DOCUMENT : "holds"
    VEHICLE ||--o{ DOCUMENT : "holds"
    TENANT ||--o{ TRIP : "owns"
    TRIP ||--o| ASSIGNMENT : "has active"
    DRIVER ||--o{ ASSIGNMENT : "drives"
    VEHICLE ||--o{ ASSIGNMENT : "is used"
    TENANT ||--o{ LETTER_TEMPLATE : "owns"
    TENANT ||--o{ LETTER_RULE : "owns"
    LETTER_RULE ||--o{ LETTER_RULE_CONFLICT_KEY : "reserves"
    LETTER_RULE ||--o{ LETTER : "issues"
    DRIVER ||--o{ LETTER : "receives"
    LETTER ||--o{ OUTBOX_MESSAGE : "queues"
    TENANT ||--o{ LETTER_SUPPRESSION : "records"
    LETTER_RULE ||--o{ LETTER_SUPPRESSION : "suppresses"
    DRIVER ||--o{ LETTER_SUPPRESSION : "for"
    TENANT ||--o{ IDEMPOTENCY_RECORD : "scopes"
    USER ||--o{ IDEMPOTENCY_RECORD : "writes"
    TENANT ||--o{ AUDIT_ENTRY : "records"
    USER ||--o{ AUDIT_ENTRY : "acts"
```

Text fallback: a tenant owns users, drivers, vehicles, trips, templates, rules,
suppressions, idempotency records and audit entries. A user has refresh tokens.
A driver and a vehicle each hold documents. A trip has zero or one active
assignment; an assignment references one driver and one vehicle. A rule reserves
one conflict key per required language, issues many letters and records
suppressions. A letter queues one or more outbox messages, one per recipient. An
idempotency record belongs to one actor, and an audit entry names one actor.

## 2. Table contract

| Table | Purpose | Primary and unique keys | Notes |
|---|---|---|---|
| `TENANT` | Client company | `Id`; `Code` unique | Three seeded companies; platform-admin create and list, audited |
| `USER` | Login identity | `Id`; `TenantId, Email` unique | Deactivated, never deleted |
| `REFRESH_TOKEN` | Session rotation | `Id`; token hash indexed | Raw token never stored |
| `DRIVER` | Person who drives | `Id`; `TenantId, Code` unique; `TenantId, LicenceNumber` unique among active | English and Bangla names |
| `VEHICLE` | Truck | `Id`; `TenantId, Registration` unique | Active flag |
| `DOCUMENT` | Licence, registration or insurance | `Id`; one active per owner and type | Issue date not in the future (application); expiry after issue; future expiry valid; renewal supersedes |
| `TRIP` | Planned journey | `Id`; `TenantId, Reference` unique | Status machine; UTC instants |
| `ASSIGNMENT` | Driver and vehicle on a trip | `Id`; one active per trip | Eligibility snapshot |
| `LETTER_TEMPLATE` | Plain-text template | `Id`; `TenantId, Code, Language, Version` unique | Approved before use |
| `LETTER_RULE` | Versioned rule | `Id`; `TenantId, RuleKey, Version` unique | Immutable once published |
| `LETTER_RULE_CONFLICT_KEY` | Published conflict reservation | `Id`; `TenantId, EventType, DocumentType, TemplateCode, Language` unique where active | One active row per required language; both English and Bangla; warning rules use None |
| `LETTER` | Rendered issuance | `Id`; `TenantId, DriverId, RuleKey, SubjectReference` unique | Immutable; carries `EventType` and the subject reference |
| `LETTER_SUPPRESSION` | Recorded suppression | `Id` | Carries `EventType`; cool-down key of driver, letter event and subject reference across rule versions; reason and lift date |
| `OUTBOX_MESSAGE` | Delivery queue | `Id` | Attempts, last error, next attempt |
| `IDEMPOTENCY_RECORD` | Mobile replay store | `Id`; `TenantId, ActorId, Key` unique | Request hash and stored response |
| `AUDIT_ENTRY` | Change history | `Id` | Append-only |

## 3. Constraints

| Constraint | Rule |
|---|---|
| Tenant ownership | Every tenant-owned row has `TenantId NOT NULL` |
| Cross-tenant reference | A child row's `TenantId` must equal its parent's; enforced by application and RLS |
| Document owner | Exactly one of `DriverId` and `VehicleId` is set; a licence requires `DriverId`; registration and insurance require `VehicleId` |
| Document expiry | `IssueDate` is not in the future, enforced in application validation in Dhaka; `ExpiryDate` is required and greater than `IssueDate`; a future expiry is valid; a missing or unparseable expiry is rejected at write. The database `CHECK` is deterministic, contains no `GETUTCDATE()` and no clock function, and there is no trigger. |
| Active document | At most one active document per owner and `DocumentType` |
| Tenant provisioning | Platform-admin create and list; `Code` unique; the `TENANT` write and its audit row commit in one transaction; duplicate code returns 409 `DUPLICATE_TENANT_CODE` |
| Assignment | `TripId`, `DriverId` and `VehicleId` belong to the same tenant; at most one active assignment per trip |
| Published rule | A row with status `Published` is never updated except to disable; `LanguagePolicy` is fixed to `DriverPreferred` |
| Rule document type | `DocumentType` is Licence, Registration, Insurance or None; warning rules use None |
| Rule version | `TenantId, RuleKey, Version` unique |
| Conflict key | Active rows unique on `TenantId, EventType, DocumentType, TemplateCode, Language`; every published rule reserves one English and one Bangla row; warning rules use `DocumentType = None` |
| Letter | Unique on the exact-rule key `TenantId, DriverId, RuleKey, SubjectReference`; carries `EventType` and the subject reference |
| Letter subject reference | `DocumentType:DocumentNumber:IssueDate`, never the database row id |
| Suppression | Cool-down key on `TenantId, DriverId, EventType, SubjectReference`; carries `Reason`, `LiftDate` and `EvaluatedAtUtc` |
| Idempotency | Unique on `TenantId, ActorId, Key` |
| Audit | No update or delete grant for the application role |
| Time | All `datetime2` columns are UTC |
| Text | All user text is `nvarchar` |

## 4. Indexes

| Index | Table | Columns | Purpose |
|---|---|---|---|
| `IX_User_Tenant_Email` | `USER` | `TenantId, Email` unique | Sign-in and duplicate email |
| `IX_Driver_Tenant_Code` | `DRIVER` | `TenantId, Code` unique | Employee code |
| `IX_Driver_Tenant_NameEn` | `DRIVER` | `TenantId, NameEn` | English search |
| `IX_Driver_Tenant_NameBn` | `DRIVER` | `TenantId, NameBn` | Bangla search |
| `IX_Vehicle_Tenant_Registration` | `VEHICLE` | `TenantId, Registration` unique | Registration and duplicate check |
| `IX_Document_Tenant_Owner_Type_Active` | `DOCUMENT` | `TenantId, DriverId, VehicleId, DocumentType, IsActive` | Eligibility lookup |
| `IX_Document_Tenant_Expiry` | `DOCUMENT` | `TenantId, ExpiryDate` | Expiring list |
| `IX_Trip_Tenant_Status_PlannedStart` | `TRIP` | `TenantId, Status, PlannedStartUtc` | Dispatch and mobile day |
| `IX_Assignment_Tenant_Trip_Active` | `ASSIGNMENT` | `TenantId, TripId, Status` | Active assignment |
| `IX_Template_Tenant_Code_Language_Version` | `LETTER_TEMPLATE` | `TenantId, Code, Language, Version` unique | Template resolution |
| `IX_Rule_Tenant_RuleKey_Version` | `LETTER_RULE` | `TenantId, RuleKey, Version` unique | Version history |
| `IX_RuleConflict_Active` | `LETTER_RULE_CONFLICT_KEY` | `TenantId, EventType, DocumentType, TemplateCode, Language` unique filtered | Publish conflict |
| `IX_Letter_Tenant_Driver_Rule_Subject` | `LETTER` | `TenantId, DriverId, RuleKey, SubjectReference` unique | One letter per episode |
| `IX_Letter_Tenant_Driver_Event_Subject` | `LETTER` | `TenantId, DriverId, EventType, SubjectReference, IssuedAtUtc` | Cool-down check and window |
| `IX_Letter_Tenant_Issued` | `LETTER` | `TenantId, IssuedAtUtc` | Letter list |
| `IX_LetterSuppression_Tenant_Driver_Event_Subject` | `LETTER_SUPPRESSION` | `TenantId, DriverId, EventType, SubjectReference` INCLUDE `LiftDate, EvaluatedAtUtc, Reason, RuleKey` | Cool-down and dry-run lift date |
| `IX_Outbox_Tenant_Status_NextAttempt` | `OUTBOX_MESSAGE` | `TenantId, Status, NextAttemptUtc` | Dispatcher claim |
| `IX_Idempotency_Tenant_Actor_Key` | `IDEMPOTENCY_RECORD` | `TenantId, ActorId, Key` unique | Replay |
| `IX_Audit_Tenant_Occurred` | `AUDIT_ENTRY` | `TenantId, OccurredUtc` | Audit query |

## 5. Row-level security

Row-level security is the second isolation layer after the EF Core query filter.

| Element | Definition |
|---|---|
| Predicate function | `fn_TenantAccessPredicate(@TenantId uniqueidentifier)` returns 1 when `@TenantId = CAST(SESSION_CONTEXT(N'TenantId') AS uniqueidentifier)` |
| Policy | `TenantSecurityPolicy` on every tenant-owned table with `FILTER` and `BLOCK` predicates for `AFTER INSERT`, `AFTER UPDATE`, `BEFORE DELETE` as supported |
| Session context | Set from the validated token at the start of every request and every background job |
| Platform admin switch | Sets a different tenant context only after the audited switch |
| Bypass | Only a migration or maintenance principal may bypass; the application role may not |

`TENANT` is the tenant root and is not covered by a tenant RLS policy. Access is
restricted by the platform-admin policy, and every create or list is audited.

## 6. Migration parity checklist

Before the first migration is accepted, compare it with this ERD.

| Check | Expected |
|---|---|
| Tables | 16 tables: Tenant, User, RefreshToken, Driver, Vehicle, Document, Trip, Assignment, LetterTemplate, LetterRule, LetterRuleConflictKey, Letter, LetterSuppression, OutboxMessage, IdempotencyRecord, AuditEntry |
| Primary keys | Every table has a `uniqueidentifier` primary key |
| Foreign keys | Every relationship in section 1 has a foreign key with the stated delete behaviour |
| Unique indexes | Every unique key in section 2 exists |
| Filtered indexes | The conflict key is filtered to active rows; the one-letter key is a plain unique index |
| Check constraints | Document owner and expiry; assignment tenant consistency. The document expiry check is deterministic and contains no clock function. |
| D-01 document dates | `DOCUMENT` has `IssueDate`, `ExpiryDate`, `Number` and `IsActive`; `CHECK (ExpiryDate > IssueDate)`; a future issue date is rejected by the application; no `GETUTCDATE()`, no clock function, no `CreatedAtUtc` comparison and no trigger |
| D-02 bilingual conflict | `LETTER_RULE_CONFLICT_KEY` has one active row per required language; unique on `TenantId, EventType, DocumentType, TemplateCode, Language`; warning rules use `DocumentType = None` |
| D-03 letter keys | `LETTER` and `LETTER_SUPPRESSION` both carry `EventType`; exact-rule unique key on `TenantId, DriverId, RuleKey, SubjectReference`; cool-down index includes `IssuedAtUtc`; suppression index includes `LiftDate`, `EvaluatedAtUtc`, `Reason` and `RuleKey` |
| TENANT write | Platform-admin create and list; `Code` unique; the `TENANT` write and its audit row commit in one transaction; duplicate code returns 409 |
| Row-level security | One policy on every tenant-owned table; `TENANT` is the root and is guarded by the platform-admin policy |
| Seed | Three companies, roles, 80 vehicles, 110 drivers, documents, templates, rules |
| Types | `nvarchar` user text, `datetime2(3)` UTC, `rowversion` mutable aggregates |
| No drift | No column, index or constraint exists only in code or only in the ERD |

## 7. Delete behaviour

| Parent | Child | Behaviour |
|---|---|---|
| Tenant | Any tenant row | Restrict; companies are not deleted |
| User | RefreshToken | Cascade |
| Driver | Document | Restrict while active; history kept |
| Vehicle | Document | Restrict while active; history kept |
| Trip | Assignment | Restrict; cancel instead of delete |
| LetterRule | ConflictKey | Cascade on rule disable through explicit update |
| Letter | OutboxMessage | Restrict; messages are kept |
| User | AuditEntry | Restrict; actor is nullable for system events |

## 8. Revision note

**2026-12-13.** Version 1.1 records the corrected decisions in the schema.

- **D-01.** `DOCUMENT` carries `IssueDate`, `ExpiryDate`, `Number` and `IsActive`.
  The migration keeps the deterministic `CHECK (ExpiryDate > IssueDate)`. A
  future issue date is rejected in application validation in Dhaka with 422; no
  clock function, `CreatedAtUtc` comparison or trigger is used. A future expiry
  is valid, and eligibility fails closed for a legacy invalid row.
- **D-02.** `LETTER_RULE_CONFLICT_KEY` has one active row per required language
  and is unique on `TenantId, EventType, DocumentType, TemplateCode, Language`.
  Every published rule reserves both English and Bangla; a warning rule uses
  `DocumentType = None`.
- **D-03.** `LETTER` and `LETTER_SUPPRESSION` both carry `EventType`. The
  exact-rule unique key remains `TenantId, DriverId, RuleKey, SubjectReference`.
  The cool-down index includes `IssuedAtUtc`; the suppression index includes
  `LiftDate`, `EvaluatedAtUtc`, `Reason` and `RuleKey`.

Tenant provisioning is added to the table contract and the parity checklist. The
16-table contract, keys, indexes, row-level security and migration parity are
aligned; no table was added or removed.

## 9. Approval

| Gate | Approver | Date |
|---|---|---|
| ERD and schema contract | Fuad Hasan, under the initial standing instruction to run inception | 2026-12-11 |
| Decision correction | Fuad Hasan, requested on his behalf | 2026-12-13 |

BMAD agent: Winston
