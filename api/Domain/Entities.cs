namespace Acme.Api.Domain;

public abstract class TenantEntity
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid TenantId { get; set; }
}

public sealed class Tenant
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string DefaultLanguage { get; set; } = "en";
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}

public sealed class User : TenantEntity
{
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public string Role { get; set; } = Roles.Driver;
    public string Name { get; set; } = string.Empty;
    public string? EmployeeId { get; set; }
    public bool IsActive { get; set; } = true;
    public int FailedLoginCount { get; set; }
    public DateTime? LockoutEndUtc { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}

public sealed class RefreshToken : TenantEntity
{
    public Guid UserId { get; set; }
    public string TokenHash { get; set; } = string.Empty;
    public DateTime ExpiresAtUtc { get; set; }
    public DateTime? RevokedAtUtc { get; set; }
}

public sealed class Driver : TenantEntity
{
    public string Code { get; set; } = string.Empty;
    public string NameEn { get; set; } = string.Empty;
    public string NameBn { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string LicenceNumber { get; set; } = string.Empty;
    public string PreferredLanguage { get; set; } = "en";
    public bool IsActive { get; set; } = true;
    public byte[]? RowVersion { get; set; }
}

public sealed class Vehicle : TenantEntity
{
    public string Registration { get; set; } = string.Empty;
    public string Make { get; set; } = string.Empty;
    public string Model { get; set; } = string.Empty;
    public int Year { get; set; }
    public bool IsActive { get; set; } = true;
    public byte[]? RowVersion { get; set; }
}

public sealed class Document : TenantEntity
{
    public Guid? DriverId { get; set; }
    public Guid? VehicleId { get; set; }
    public string DocumentType { get; set; } = string.Empty;
    public string Number { get; set; } = string.Empty;
    public DateOnly IssueDate { get; set; }
    public DateOnly ExpiryDate { get; set; }
    public bool IsActive { get; set; } = true;
    public Guid? SupersededById { get; set; }
    public string? FileName { get; set; }
    public string? ContentType { get; set; }
    public long? FileSize { get; set; }
    public byte[]? FileData { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}

public sealed class WarningEpisode : TenantEntity
{
    public Guid DriverId { get; set; }
    public string Reason { get; set; } = string.Empty;
    public Guid? CreatedByUserId { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}

public sealed class RuleEvaluationRun : TenantEntity
{
    public Guid RuleId { get; set; }
    public DateOnly LastEvaluatedDhaka { get; set; }
    public DateTime LastRunUtc { get; set; } = DateTime.UtcNow;
}

public sealed class Trip : TenantEntity
{
    public string Reference { get; set; } = string.Empty;
    public string? Origin { get; set; }
    public string? Destination { get; set; }
    public string? RouteNotes { get; set; }
    public string Status { get; set; } = TripStatuses.Planned;
    public DateTime PlannedStartUtc { get; set; }
    public DateTime PlannedEndUtc { get; set; }
    public DateTime? StartedAtUtc { get; set; }
    public DateTime? CompletedAtUtc { get; set; }
    public byte[]? RowVersion { get; set; }
}

public sealed class Assignment : TenantEntity
{
    public Guid TripId { get; set; }
    public Guid DriverId { get; set; }
    public Guid VehicleId { get; set; }
    public DateTime CheckedAtUtc { get; set; }
    public string EligibilitySnapshot { get; set; } = string.Empty;
    public string Status { get; set; } = "active";
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? CancelledAtUtc { get; set; }
}

public sealed class LetterTemplate : TenantEntity
{
    public string Code { get; set; } = string.Empty;
    public string Language { get; set; } = "en";
    public int Version { get; set; } = 1;
    public string SubjectTemplate { get; set; } = string.Empty;
    public string BodyTemplate { get; set; } = string.Empty;
    public bool IsApproved { get; set; }
    public Guid? ApprovedByUserId { get; set; }
    public DateTime? ApprovedAtUtc { get; set; }
}

public sealed class LetterRule : TenantEntity
{
    public Guid RuleKey { get; set; } = Guid.NewGuid();
    public int Version { get; set; } = 1;
    public string Name { get; set; } = string.Empty;
    public string EventType { get; set; } = RuleEvents.InsuranceExpiry;
    public string DocumentType { get; set; } = DocumentTypes.Insurance;
    public string Direction { get; set; } = "before";
    public int OffsetDays { get; set; }
    public int CoolDownDays { get; set; } = 30;
    public string TemplateCode { get; set; } = string.Empty;
    public string LanguagePolicy { get; set; } = "driver_preferred";
    public string RecipientRoles { get; set; } = "driver,fleet_manager";
    public string Status { get; set; } = RuleStatuses.Draft;
    public Guid? CreatedByUserId { get; set; }
    public DateTime? PublishedAtUtc { get; set; }
    public DateTime? DisabledAtUtc { get; set; }
    public string? DisableReason { get; set; }
}

public sealed class LetterRuleConflictKey : TenantEntity
{
    public Guid RuleId { get; set; }
    public string EventType { get; set; } = string.Empty;
    public string DocumentType { get; set; } = string.Empty;
    public string TemplateCode { get; set; } = string.Empty;
    public string Language { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
}

public sealed class Letter : TenantEntity
{
    public Guid DriverId { get; set; }
    public Guid RuleId { get; set; }
    public Guid RuleKey { get; set; }
    public string EventType { get; set; } = string.Empty;
    public string SubjectReference { get; set; } = string.Empty;
    public string Language { get; set; } = "en";
    public string Subject { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public string Status { get; set; } = LetterStatuses.Queued;
    public DateTime IssuedAtUtc { get; set; } = DateTime.UtcNow;
    public Guid? CreatedByUserId { get; set; }
}

public sealed class LetterSuppression : TenantEntity
{
    public Guid DriverId { get; set; }
    public Guid RuleId { get; set; }
    public Guid RuleKey { get; set; }
    public string EventType { get; set; } = string.Empty;
    public string SubjectReference { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
    public DateOnly LiftDate { get; set; }
    public DateTime EvaluatedAtUtc { get; set; } = DateTime.UtcNow;
}

public sealed class OutboxMessage : TenantEntity
{
    public Guid LetterId { get; set; }
    public string RecipientRole { get; set; } = string.Empty;
    public string RecipientEmail { get; set; } = string.Empty;
    public string Subject { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public string Status { get; set; } = "pending";
    public int Attempts { get; set; }
    public DateTime? NextAttemptUtc { get; set; }
    public string? LastError { get; set; }
    public DateTime? SentAtUtc { get; set; }
    public byte[]? RowVersion { get; set; }
}

public sealed class IdempotencyRecord : TenantEntity
{
    public Guid ActorId { get; set; }
    public string Key { get; set; } = string.Empty;
    public string RequestHash { get; set; } = string.Empty;
    public string Method { get; set; } = string.Empty;
    public string Path { get; set; } = string.Empty;
    public int ResponseStatus { get; set; }
    public string ResponseBody { get; set; } = string.Empty;
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime ExpiresAtUtc { get; set; }
}

public sealed class AuditEntry : TenantEntity
{
    public Guid? ActorId { get; set; }
    public string Entity { get; set; } = string.Empty;
    public Guid EntityId { get; set; }
    public string Action { get; set; } = string.Empty;
    public string? BeforeValue { get; set; }
    public string? AfterValue { get; set; }
    public string? CorrelationId { get; set; }
    public DateTime OccurredUtc { get; set; } = DateTime.UtcNow;
}

public static class Roles
{
    public const string PlatformAdmin = "platform_admin";
    public const string CompanyAdmin = "company_admin";
    public const string FleetManager = "fleet_manager";
    public const string HrOfficer = "hr_officer";
    public const string Driver = "driver";

    public static readonly string[] All =
        [PlatformAdmin, CompanyAdmin, FleetManager, HrOfficer, Driver];
}

public static class DocumentTypes
{
    public const string Licence = "licence";
    public const string Registration = "registration";
    public const string Insurance = "insurance";
    public const string None = "none";

    public static readonly string[] All = [Licence, Registration, Insurance];
}

public static class RuleEvents
{
    public const string LicenceExpiry = "licence_expiry";
    public const string RegistrationExpiry = "registration_expiry";
    public const string InsuranceExpiry = "insurance_expiry";
    public const string Warning = "warning";

    public static readonly string[] All =
        [LicenceExpiry, RegistrationExpiry, InsuranceExpiry, Warning];
}

public static class RuleStatuses
{
    public const string Draft = "draft";
    public const string Published = "published";
    public const string Disabled = "disabled";
    public const string Superseded = "superseded";
}

public static class TripStatuses
{
    public const string Planned = "planned";
    public const string Assigned = "assigned";
    public const string InProgress = "in_progress";
    public const string Completed = "completed";
    public const string Cancelled = "cancelled";
}

public static class LetterStatuses
{
    public const string Queued = "queued";
    public const string Sent = "sent";
    public const string Failed = "failed";
    public const string DeadLetter = "dead_letter";
}
