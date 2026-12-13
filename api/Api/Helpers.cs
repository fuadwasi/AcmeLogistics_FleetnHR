using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Acme.Api.Application;
using Acme.Api.Domain;
using Microsoft.EntityFrameworkCore;
using Acme.Api.Infrastructure;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Acme.Api.Api;

public static class ApiProblems
{
    public static IResult Problem(
        string code,
        int status,
        string detail,
        IReadOnlyDictionary<string, object?>? extensions = null)
    {
        var values = new Dictionary<string, object?> { ["code"] = code };
        if (extensions is not null)
        {
            foreach (var (key, value) in extensions)
            {
                values[key] = value;
            }
        }

        return Results.Problem(
            statusCode: status,
            title: code,
            detail: detail,
            extensions: values);
    }

    public static IResult NotFound() =>
        Problem("NOT_FOUND", StatusCodes.Status404NotFound, "The requested record was not found.");

    public static IResult Conflict(string code, string detail, object? extra = null) =>
        Problem(code, StatusCodes.Status409Conflict, detail,
            extra is null ? null : new Dictionary<string, object?> { ["details"] = extra });

    public static IResult Validation(IEnumerable<ValidationError> errors)
    {
        var map = errors
            .GroupBy(e => e.Field)
            .ToDictionary(
                g => g.Key,
                g => g.Select(e => e.Message).ToArray());
        return Results.ValidationProblem(
            map,
            statusCode: StatusCodes.Status422UnprocessableEntity,
            title: "Validation failed");
    }

    public static IResult Forbidden(string code = "FORBIDDEN_ROLE", string detail = "The caller lacks the required role.") =>
        Problem(code, StatusCodes.Status403Forbidden, detail);
}

public static class ApiHelpers
{
    public static (int page, int pageSize) Page(int? page, int? pageSize)
    {
        var p = Math.Max(page ?? 1, 1);
        var s = Math.Clamp(pageSize ?? 20, 1, 100);
        return (p, s);
    }

    public static string? QueryStringFilter(string? filter) =>
        string.IsNullOrWhiteSpace(filter) ? null : filter.Trim();

    public static string HashRequest(HttpRequest request, string body)
    {
        var raw = $"{request.Method}:{request.Path}:{body}";
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(raw)));
    }

    public static bool IsValidIdempotencyKey(string? key) =>
        !string.IsNullOrWhiteSpace(key) && key.Length is >= 8 and <= 128;

    public static string DocumentStatus(Document document, DateTime nowUtc)
    {
        var today = DhakaClock.DhakaDate(nowUtc);
        if (document.IssueDate > today || document.ExpiryDate <= document.IssueDate)
        {
            return "invalid";
        }

        if (document.ExpiryDate < today)
        {
            return "expired";
        }

        return document.ExpiryDate <= today.AddDays(30) ? "expiring" : "valid";
    }

    public static async Task AuditAsync(
        AppDbContext db,
        ITenantContext tenant,
        string entity,
        Guid entityId,
        string action,
        object? before,
        object? after,
        CancellationToken cancellationToken)
    {
        db.AuditEntries.Add(new AuditEntry
        {
            TenantId = tenant.TenantId,
            ActorId = tenant.UserId,
            Entity = entity,
            EntityId = entityId,
            Action = action,
            BeforeValue = before is null ? null : JsonSerializer.Serialize(before),
            AfterValue = after is null ? null : JsonSerializer.Serialize(after),
            CorrelationId = tenant.CorrelationId,
            OccurredUtc = DateTime.UtcNow
        });
        await db.SaveChangesAsync(cancellationToken);
    }

    public static IResult Page<T>(IReadOnlyList<T> items, int page, int pageSize, int total) =>
        Results.Ok(new PagedResult<T>(items, page, pageSize, total));
}
