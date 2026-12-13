# Component Methods

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Document:** High-level method signatures
**Version:** 1.0
**Date:** 2026-12-11
**Status:** Approved for design
**Owner:** Fuad Hasan, learner

These signatures define the component interface. Detailed business rules live in
`requirements.md`, `srs.md` and the functional design of each construction unit.

## 1. Identity and Access

| Method | Input | Output | Purpose |
|---|---|---|---|
| `SignInAsync` | `LoginRequest` | `AuthResult` | Validate credentials, issue access and refresh tokens |
| `RefreshAsync` | `RefreshRequest` | `AuthResult` | Rotate a refresh token |
| `LogoutAsync` | `RefreshToken` | `void` | Revoke the refresh token |
| `LockoutAsync` | `UserId`, `Instant` | `void` | Lock an account after repeated failures and audit it |
| `CreateUserAsync` | `CreateUserRequest`, `Actor` | `UserDto` | Create a user inside the actor's company |
| `UpdateUserAsync` | `UserId`, `UpdateUserRequest`, `Actor` | `UserDto` | Edit role or profile |
| `DeactivateUserAsync` | `UserId`, `Actor` | `void` | Deactivate and audit |
| `AuthorizeAsync` | `Actor`, `Policy` | `Decision` | Enforce a server-side policy |

## 2. Tenant Context

| Method | Input | Output | Purpose |
|---|---|---|---|
| `ResolveAsync` | `ClaimsPrincipal` | `TenantContext` | Read company, actor and role from the token |
| `ApplyQueryFilter` | `ModelBuilder` | `void` | Add the `TenantId` filter |
| `SetSessionContextAsync` | `TenantId`, `Connection` | `void` | Set SQL Server `SESSION_CONTEXT` for RLS |
| `SwitchTenantAsync` | `TenantId`, `Reason`, `Actor` | `TenantContext` | Explicit, audited platform switch |
| `EnsureInScope` | `TenantId`, `Actor` | `void` | Throw 404 for a foreign or out-of-scope record |

## 3. Audit

| Method | Input | Output | Purpose |
|---|---|---|---|
| `WriteAsync` | `AuditEntry` | `void` | Insert an audit row in the current transaction |
| `CaptureAsync` | `Entity`, `Action`, `Actor` | `AuditEntry` | Build before and after values |
| `QueryAsync` | `AuditQuery`, `Actor` | `PagedResult` | Paged, company-scoped read |
| `RejectMutation` | `AuditEntry` | `void` | Reject update or delete |

## 4. Fleet

| Method | Input | Output | Purpose |
|---|---|---|---|
| `CreateVehicleAsync` | `CreateVehicleRequest`, `Actor` | `VehicleDto` | Create a vehicle in the actor's company |
| `UpdateVehicleAsync` | `VehicleId`, `UpdateVehicleRequest`, `Actor` | `VehicleDto` | Edit a vehicle |
| `ListVehiclesAsync` | `VehicleQuery`, `Actor` | `PagedResult` | Paged, sorted, filtered list |
| `CreateDriverAsync` | `CreateDriverRequest`, `Actor` | `DriverDto` | Create a driver with both names and language |
| `UpdateDriverAsync` | `DriverId`, `UpdateDriverRequest`, `Actor` | `DriverDto` | Edit a driver |
| `ListDriversAsync` | `DriverQuery`, `Actor` | `PagedResult` | Bilingual search and paging |
| `RecordDocumentAsync` | `CreateDocumentRequest`, `Actor` | `DocumentDto` | Record a licence, registration or insurance |
| `RenewDocumentAsync` | `DocumentId`, `RenewDocumentRequest`, `Actor` | `DocumentDto` | Supersede the active document |
| `GetDocumentStatusAsync` | `DocumentId`, `Instant` | `DocumentStatus` | Valid, expiring, expired or missing |

## 5. Eligibility

| Method | Input | Output | Purpose |
|---|---|---|---|
| `EvaluateAsync` | `DriverId`, `VehicleId`, `Instant` | `EligibilityDecision` | Check the three documents at the instant |
| `EvaluateForAssignmentAsync` | `AssignmentRequest`, `Actor` | `EligibilityDecision` | Check at the planned start |
| `EvaluateForStartAsync` | `TripId`, `Actor`, `Instant` | `EligibilityDecision` | Re-check at the actual start |
| `ToSnapshot` | `EligibilityDecision` | `string` | Serialize the decision for the assignment |
| `ToProblem` | `EligibilityDecision` | `ProblemDetails` | Build the 409 contract |
| `IsExpired` | `ExpiryDate`, `Instant` | `bool` | Apply the Dhaka boundary |

## 6. Dispatch

| Method | Input | Output | Purpose |
|---|---|---|---|
| `CreateAssignmentAsync` | `CreateAssignmentRequest`, `Actor` | `AssignmentDto` | Check eligibility, write assignment and snapshot |
| `CancelAssignmentAsync` | `AssignmentId`, `Reason`, `Actor` | `void` | Cancel with audit |
| `ListAssignmentsAsync` | `AssignmentQuery`, `Actor` | `PagedResult` | Paged dispatch list |
| `StartTripAsync` | `TripId`, `Actor`, `Instant` | `TripDto` | Re-check eligibility and start |
| `CompleteTripAsync` | `TripId`, `Actor`, `Instant` | `TripDto` | Complete once |
| `TransitionAsync` | `Trip`, `TripStatus`, `Actor` | `Trip` | Enforce the state machine |
| `GetTripAsync` | `TripId`, `Actor` | `TripDto` | Scoped read |

## 7. Mobile Gateway

| Method | Input | Output | Purpose |
|---|---|---|---|
| `GetDayAsync` | `DriverId`, `Instant` | `DayDto` | One-call day payload |
| `StartAsync` | `TripId`, `IdempotencyKey`, `Request`, `Actor` | `MobileResult` | Replay, conflict or start |
| `CompleteAsync` | `TripId`, `IdempotencyKey`, `Request`, `Actor` | `MobileResult` | Replay, conflict or complete |
| `FindReplayAsync` | `TenantId`, `ActorId`, `Key` | `IdempotencyRecord` | Look up a stored response |
| `StoreReplayAsync` | `IdempotencyRecord` | `void` | Store key, hash and response in the transaction |
| `HashRequest` | `HttpRequest` | `string` | Stable request hash |
| `EnsureVersion` | `Version` | `void` | 404 for an unknown major version |

## 8. Templates

| Method | Input | Output | Purpose |
|---|---|---|---|
| `CreateTemplateAsync` | `CreateTemplateRequest`, `Actor` | `TemplateDto` | Store a plain-text template |
| `ApproveTemplateAsync` | `TemplateId`, `Actor` | `TemplateDto` | Approve for use |
| `ValidatePlaceholders` | `Template`, `EventType` | `ValidationResult` | Check the whitelist |
| `Render` | `Template`, `Data` | `RenderResult` | Substitute values only |
| `ResolveAsync` | `TenantId`, `Code`, `Language` | `TemplateDto` | Pick the approved version |
| `EncodeForHtml` | `string` | `string` | Encode for the print view |

## 9. Rules

| Method | Input | Output | Purpose |
|---|---|---|---|
| `CreateDraftAsync` | `CreateRuleRequest`, `Actor` | `RuleDto` | Save a draft |
| `UpdateDraftAsync` | `RuleId`, `UpdateRuleRequest`, `Actor` | `RuleDto` | Edit a draft only |
| `ValidateAsync` | `RuleId`, `Actor` | `ValidationResult` | Return every error at once |
| `PublishAsync` | `RuleId`, `Actor` | `RuleDto` | Re-validate, conflict-check and create a version |
| `DisableAsync` | `RuleId`, `Reason`, `Actor` | `RuleDto` | Disable with audit |
| `BuildConflictKeys` | `Rule` | `IReadOnlyList` | One key per required language, English and Bangla |
| `CheckConflictAsync` | `Rule` | `ConflictResult` | Name the existing rule |
| `GetVersionsAsync` | `RuleKey`, `Actor` | `PagedResult` | Read version history |

## 10. Letters

| Method | Input | Output | Purpose |
|---|---|---|---|
| `EvaluateAsync` | `Rule`, `DateRange`, `Filter` | `EvaluationResult` | Shared live and dry-run engine |
| `ComputeFireDate` | `ExpiryDate`, `Direction`, `OffsetDays` | `DateOnly` | Exact Dhaka fire date |
| `MoveToWorkingDay` | `DateOnly` | `DateOnly` | Friday and Saturday to Sunday |
| `CheckCoolDown` | `CoolDownKey` | `Suppression` | Reason and lift date for driver, event and subject |
| `IssueAsync` | `Rule`, `Driver`, `Subject`, `Actor` | `LetterDto` | Render and store the letter |
| `QueueAsync` | `Letter` | `OutboxMessage` | Write the outbox in the transaction |
| `ResendAsync` | `LetterId`, `Actor` | `OutboxMessage` | Add a delivery attempt |

## 11. Outbox

| Method | Input | Output | Purpose |
|---|---|---|---|
| `ClaimBatchAsync` | `BatchSize`, `Instant` | `IReadOnlyList` | Lock a batch for one worker |
| `SendAsync` | `OutboxMessage` | `DeliveryResult` | Call the SMTP adapter |
| `ScheduleRetry` | `OutboxMessage`, `Instant` | `void` | Apply the backoff |
| `DeadLetter` | `OutboxMessage`, `Error` | `void` | Mark dead-letter with the last error |
| `MarkSent` | `OutboxMessage`, `Instant` | `void` | Record success |

## 12. Dry Run

| Method | Input | Output | Purpose |
|---|---|---|---|
| `RunAsync` | `RuleId`, `DateRange`, `Filter`, `Actor` | `DryRunResult` | Read-only evaluation |
| `Summarize` | `EvaluationResult` | `DryRunSummary` | Plain-language counts |
| `AssertNoWrites` | `UnitOfWork` | `void` | Reject any business write |

## 13. Platform

| Method | Input | Output | Purpose |
|---|---|---|---|
| `Problem` | `Code`, `Status`, `Detail` | `ProblemDetails` | Stable error body |
| `Page` | `Page`, `PageSize` | `PageRequest` | Cap at 100 |
| `Correlate` | `HttpContext` | `string` | Accept or generate the correlation id |
| `Health` | `none` | `HealthReport` | Liveness and readiness |

## 14. Approval

| Gate | Approver | Date |
|---|---|---|
| Component methods | Fuad Hasan, under the initial standing instruction to run inception | 2026-12-11 |

BMAD agent: Winston
