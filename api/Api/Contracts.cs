namespace Acme.Api.Api;

public sealed record LoginRequest(string TenantCode, string Email, string Password);
public sealed record RefreshRequest(string RefreshToken);
public sealed record UserCreateRequest(string Email, string Password, string Role, string Name, string? EmployeeId);
public sealed record UserUpdateRequest(string? Name, string? Role, bool? IsActive, string? EmployeeId);
public sealed record VehicleRequest(string Registration, string Make, string Model, int Year, bool? IsActive);
public sealed record DriverRequest(
    string Code,
    string NameEn,
    string NameBn,
    string Phone,
    string Email,
    string LicenceNumber,
    string PreferredLanguage,
    bool? IsActive);
public sealed record DocumentRequest(
    Guid? DriverId,
    Guid? VehicleId,
    string DocumentType,
    string Number,
    DateOnly IssueDate,
    DateOnly ExpiryDate);
public sealed record AssignmentRequest(Guid TripId, Guid DriverId, Guid VehicleId, DateTime? PlannedStartUtc);
public sealed record TripCreateRequest(
    string Reference,
    string? Origin,
    string? Destination,
    string? RouteNotes,
    DateTime PlannedStartUtc,
    DateTime PlannedEndUtc);
public sealed record TripActionRequest(DateTime? ClientRecordedAt);
public sealed record TemplateRequest(string Code, string Language, string SubjectTemplate, string BodyTemplate);
public sealed record RuleRequest(
    string Name,
    string EventType,
    string DocumentType,
    string Direction,
    int OffsetDays,
    int CoolDownDays,
    string TemplateCode,
    string RecipientRoles);
public sealed record DryRunRequest(DateOnly From, DateOnly To, Guid? DriverId, Guid? VehicleId);
public sealed record TenantRequest(string Code, string Name, string? DefaultLanguage);
public sealed record LetterResendRequest(string? Reason);
public sealed record RuleDisableRequest(string? Reason);
public sealed record WarningRequest(Guid DriverId, string Reason);

public sealed record PagedResult<T>(IReadOnlyList<T> Items, int Page, int PageSize, int Total);
