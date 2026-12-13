namespace Acme.Api.Domain;

public static class DhakaClock
{
    public static readonly TimeZoneInfo Dhaka =
        TimeZoneInfo.FindSystemTimeZoneById("Bangladesh Standard Time");

    public static DateTime NowUtc => DateTime.UtcNow;

    public static DateTime ToDhaka(DateTime utc) =>
        TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utc, DateTimeKind.Utc), Dhaka);

    public static DateTime ToUtc(DateTime dhaka) =>
        TimeZoneInfo.ConvertTimeToUtc(DateTime.SpecifyKind(dhaka, DateTimeKind.Unspecified), Dhaka);

    public static DateOnly DhakaDate(DateTime utc) =>
        DateOnly.FromDateTime(ToDhaka(utc));

    public static DateOnly TodayDhaka => DhakaDate(NowUtc);

    public static bool IsExpired(DateOnly expiryDate, DateTime instantUtc) =>
        expiryDate < DhakaDate(instantUtc);

    public static bool IsWeekend(DateOnly date) =>
        date.DayOfWeek is DayOfWeek.Friday or DayOfWeek.Saturday;

    public static DateOnly NextWorkingDay(DateOnly date)
    {
        var next = date;
        while (IsWeekend(next))
        {
            next = next.AddDays(1);
        }

        return next;
    }

    public static DateOnly FireDate(DateOnly expiryDate, string direction, int offsetDays)
    {
        var date = direction == "after"
            ? expiryDate.AddDays(offsetDays)
            : expiryDate.AddDays(-offsetDays);
        return NextWorkingDay(date);
    }
}

public sealed record DocumentCheck(
    string Type,
    Guid? DocumentId,
    DateOnly? ExpiryDate,
    string Status,
    string? Reason);

public sealed record EligibilityDecision(
    bool IsEligible,
    DateTime CheckedAtUtc,
    DateOnly CheckedAtDhaka,
    IReadOnlyList<DocumentCheck> Documents,
    string? FailureCode);

public static class EligibilityService
{
    public static EligibilityDecision Evaluate(
        Driver driver,
        Vehicle vehicle,
        IReadOnlyCollection<Document> documents,
        DateTime instantUtc)
    {
        var checks = new List<DocumentCheck>();
        var dhakaDate = DhakaClock.DhakaDate(instantUtc);

        AddCheck(
            checks,
            DocumentTypes.Licence,
            documents.Where(d => d.DriverId == driver.Id && d.DocumentType == DocumentTypes.Licence && d.IsActive),
            dhakaDate);
        AddCheck(
            checks,
            DocumentTypes.Registration,
            documents.Where(d => d.VehicleId == vehicle.Id && d.DocumentType == DocumentTypes.Registration && d.IsActive),
            dhakaDate);
        AddCheck(
            checks,
            DocumentTypes.Insurance,
            documents.Where(d => d.VehicleId == vehicle.Id && d.DocumentType == DocumentTypes.Insurance && d.IsActive),
            dhakaDate);

        if (!driver.IsActive)
        {
            return new EligibilityDecision(
                false,
                instantUtc,
                dhakaDate,
                checks,
                "DRIVER_INACTIVE");
        }

        if (!vehicle.IsActive)
        {
            return new EligibilityDecision(
                false,
                instantUtc,
                dhakaDate,
                checks,
                "VEHICLE_INACTIVE");
        }

        var failed = checks.FirstOrDefault(c => c.Status is "expired" or "missing" or "invalid");
        return new EligibilityDecision(
            failed is null,
            instantUtc,
            dhakaDate,
            checks,
            failed is null ? null : "DOCUMENT_EXPIRED");
    }

    private static void AddCheck(
        ICollection<DocumentCheck> checks,
        string type,
        IEnumerable<Document> matches,
        DateOnly dhakaDate)
    {
        var document = matches
            .OrderByDescending(d => d.CreatedAtUtc)
            .FirstOrDefault();

        if (document is null)
        {
            checks.Add(new DocumentCheck(type, null, null, "missing", "No active document."));
            return;
        }

        if (document.IssueDate > dhakaDate)
        {
            checks.Add(new DocumentCheck(
                type,
                document.Id,
                document.ExpiryDate,
                "invalid",
                "Issue date is in the future."));
            return;
        }

        if (document.ExpiryDate <= document.IssueDate)
        {
            checks.Add(new DocumentCheck(
                type,
                document.Id,
                document.ExpiryDate,
                "invalid",
                "Expiry must be after the issue date."));
            return;
        }

        var expired = document.ExpiryDate < dhakaDate;
        var expiring = !expired && document.ExpiryDate <= dhakaDate.AddDays(30);
        checks.Add(new DocumentCheck(
            type,
            document.Id,
            document.ExpiryDate,
            expired ? "expired" : expiring ? "expiring" : "valid",
            expired ? $"Expired on {document.ExpiryDate:yyyy-MM-dd} in Dhaka." : null));
    }
}
