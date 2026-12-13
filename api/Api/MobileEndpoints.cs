using System.Security.Claims;
using System.Text.Json;
using Acme.Api.Domain;
using Acme.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace Acme.Api.Api;

public static class MobileEndpoints
{
    public static void Map(WebApplication app)
    {
        var mobile = app.MapGroup("/api/mobile/v1").RequireAuthorization("Driver");
        mobile.MapGet("/me/day", Day);
        mobile.MapPost("/trips/{id:guid}/start", Start);
        mobile.MapPost("/trips/{id:guid}/complete", Complete);
        mobile.MapGet("/me/letters", MyLetters);
        mobile.MapGet("/me/letters/{id:guid}", MyLetter);
    }

    private static async Task<IResult> Day(
        AppDbContext db,
        ITenantContext tenant,
        ClaimsPrincipal principal,
        CancellationToken ct)
    {
        var driver = await CurrentDriver(db, principal, ct);
        if (driver is null) return ApiProblems.NotFound();

        var assignment = await db.Assignments.AsNoTracking()
            .Where(a => a.DriverId == driver.Id && a.Status == "active")
            .OrderByDescending(a => a.CreatedAtUtc)
            .FirstOrDefaultAsync(ct);
        var trip = assignment is null
            ? null
            : await db.Trips.AsNoTracking().FirstOrDefaultAsync(t => t.Id == assignment.TripId, ct);
        var vehicle = assignment is null
            ? null
            : await db.Vehicles.AsNoTracking().FirstOrDefaultAsync(v => v.Id == assignment.VehicleId, ct);
        var documents = await db.Documents.AsNoTracking()
            .Where(d => (d.DriverId == driver.Id || (vehicle != null && d.VehicleId == vehicle.Id)) && d.IsActive)
            .ToListAsync(ct);

        var warnings = documents
            .Select(d => new
            {
                status = ApiHelpers.DocumentStatus(d, DateTime.UtcNow),
                type = d.DocumentType,
                expiryDate = d.ExpiryDate
            })
            .Where(d => d.status is "expiring" or "expired" or "invalid")
            .Select(d => new
            {
                code = d.status == "expired" ? "DOCUMENT_EXPIRED" : "DOCUMENT_EXPIRING",
                messageEn = d.status == "expired"
                    ? $"{d.type} expired on {d.expiryDate:yyyy-MM-dd}."
                    : $"{d.type} expires on {d.expiryDate:yyyy-MM-dd}.",
                messageBn = d.status == "expired"
                    ? $"{d.type} {d.expiryDate:yyyy-MM-dd} তারিখে শেষ হয়েছে।"
                    : $"{d.type} {d.expiryDate:yyyy-MM-dd} তারিখে শেষ হবে।"
            })
            .ToList();

        return Results.Ok(new
        {
            driver = new
            {
                driver.Id,
                driver.NameEn,
                driver.NameBn,
                driver.PreferredLanguage
            },
            dhakaDate = DhakaClock.TodayDhaka.ToString("yyyy-MM-dd"),
            assignment = assignment is null ? null : new
            {
                assignment.Id,
                assignment.TripId,
                assignment.Status,
                vehicle = vehicle is null ? null : new { vehicle.Registration },
                trip = trip is null ? null : new
                {
                    trip.Id,
                    trip.Reference,
                    trip.Status,
                    plannedStartDhaka = DhakaClock.ToDhaka(trip.PlannedStartUtc)
                }
            },
            documents = documents.Select(d => new
            {
                d.Id,
                d.DocumentType,
                d.Number,
                d.ExpiryDate,
                status = ApiHelpers.DocumentStatus(d, DateTime.UtcNow)
            }),
            warnings
        });
    }

    private static async Task<IResult> Start(
        Guid id,
        TripActionRequest body,
        HttpRequest request,
        AppDbContext db,
        ITenantContext tenant,
        ClaimsPrincipal principal,
        CancellationToken ct)
    {
        return await ActOnTrip(id, body, request, db, tenant, principal, start: true, ct);
    }

    private static async Task<IResult> Complete(
        Guid id,
        TripActionRequest body,
        HttpRequest request,
        AppDbContext db,
        ITenantContext tenant,
        ClaimsPrincipal principal,
        CancellationToken ct)
    {
        return await ActOnTrip(id, body, request, db, tenant, principal, start: false, ct);
    }

    private static async Task<IResult> ActOnTrip(
        Guid id,
        TripActionRequest body,
        HttpRequest request,
        AppDbContext db,
        ITenantContext tenant,
        ClaimsPrincipal principal,
        bool start,
        CancellationToken ct)
    {
        var key = request.Headers["Idempotency-Key"].FirstOrDefault();
        if (!ApiHelpers.IsValidIdempotencyKey(key))
        {
            return ApiProblems.Problem(
                "IDEMPOTENCY_KEY_REQUIRED",
                StatusCodes.Status400BadRequest,
                "The Idempotency-Key header is required and must be 8 to 128 characters.");
        }

        var idempotencyKey = key!;
        var driver = await CurrentDriver(db, principal, ct);
        if (driver is null) return ApiProblems.NotFound();

        var bodyJson = JsonSerializer.Serialize(body);
        var hash = ApiHelpers.HashRequest(request, bodyJson);
        var existing = await db.IdempotencyRecords
            .FirstOrDefaultAsync(r => r.ActorId == tenant.UserId && r.Key == idempotencyKey, ct);
        if (existing is not null)
        {
            if (existing.RequestHash != hash)
            {
                return ApiProblems.Conflict(
                    "IDEMPOTENCY_CONFLICT",
                    "The same Idempotency-Key was used with a different request body.");
            }

            return Results.Content(
                existing.ResponseBody,
                "application/json",
                System.Text.Encoding.UTF8,
                existing.ResponseStatus);
        }

        var trip = await db.Trips.FirstOrDefaultAsync(t => t.Id == id, ct);
        var assignment = await db.Assignments
            .FirstOrDefaultAsync(a => a.TripId == id && a.DriverId == driver.Id && a.Status == "active", ct);
        if (trip is null || assignment is null) return ApiProblems.NotFound();

        if (!start && trip.Status == TripStatuses.Completed)
        {
            return await StoreAndReturn(db, tenant, idempotencyKey, hash, request, 200, TripState(trip), ct);
        }

        if (start && trip.Status == TripStatuses.InProgress)
        {
            return await StoreAndReturn(db, tenant, idempotencyKey, hash, request, 200, TripState(trip), ct);
        }

        var expected = start ? TripStatuses.Assigned : TripStatuses.InProgress;
        if (trip.Status != expected)
        {
            return ApiProblems.Conflict("INVALID_TRANSITION", "The trip cannot perform this action in its current state.");
        }

        if (start)
        {
            var vehicle = await db.Vehicles.FirstOrDefaultAsync(v => v.Id == assignment.VehicleId, ct);
            var documents = await db.Documents
                .Where(d => (d.DriverId == driver.Id || (vehicle != null && d.VehicleId == vehicle.Id)) && d.IsActive)
                .ToListAsync(ct);
            var decision = vehicle is null
                ? new EligibilityDecision(false, DateTime.UtcNow, DhakaClock.TodayDhaka,
                    Array.Empty<DocumentCheck>(), "VEHICLE_INACTIVE")
                : EligibilityService.Evaluate(driver, vehicle, documents, DateTime.UtcNow);
            if (!decision.IsEligible)
            {
                var failing = decision.Documents.FirstOrDefault(d => d.Status is "expired" or "missing" or "invalid");
                return await StoreAndReturnProblem(
                    db, tenant, idempotencyKey, hash, request,
                    409,
                    "DOCUMENT_EXPIRED",
                    "A document is not valid in Dhaka.",
                    new { document = failing },
                    ct);
            }

            trip.Status = TripStatuses.InProgress;
            trip.StartedAtUtc = DateTime.UtcNow;
        }
        else
        {
            trip.Status = TripStatuses.Completed;
            trip.CompletedAtUtc = DateTime.UtcNow;
        }

        await ApiHelpers.AuditAsync(db, tenant, "Trip", trip.Id, start ? "start" : "complete", null, TripState(trip), ct);
        return await StoreAndReturn(db, tenant, idempotencyKey, hash, request, 200, TripState(trip), ct);
    }

    private static async Task<IResult> StoreAndReturn(
        AppDbContext db,
        ITenantContext tenant,
        string key,
        string hash,
        HttpRequest request,
        int status,
        object payload,
        CancellationToken ct)
    {
        var json = JsonSerializer.Serialize(payload);
        db.IdempotencyRecords.Add(new IdempotencyRecord
        {
            TenantId = tenant.TenantId,
            ActorId = tenant.UserId ?? Guid.Empty,
            Key = key,
            RequestHash = hash,
            Method = request.Method,
            Path = request.Path,
            ResponseStatus = status,
            ResponseBody = json,
            ExpiresAtUtc = DateTime.UtcNow.AddHours(24)
        });
        await db.SaveChangesAsync(ct);
        return Results.Content(json, "application/json", System.Text.Encoding.UTF8, status);
    }

    private static async Task<IResult> StoreAndReturnProblem(
        AppDbContext db,
        ITenantContext tenant,
        string key,
        string hash,
        HttpRequest request,
        int status,
        string code,
        string detail,
        object? details,
        CancellationToken ct)
    {
        var json = JsonSerializer.Serialize(
            new
            {
                type = "https://tools.ietf.org/html/rfc9110#section-15.5.10",
                title = code,
                status,
                detail,
                code,
                details
            },
            new JsonSerializerOptions(JsonSerializerDefaults.Web));

        db.IdempotencyRecords.Add(new IdempotencyRecord
        {
            TenantId = tenant.TenantId,
            ActorId = tenant.UserId ?? Guid.Empty,
            Key = key,
            RequestHash = hash,
            Method = request.Method,
            Path = request.Path,
            ResponseStatus = status,
            ResponseBody = json,
            ExpiresAtUtc = DateTime.UtcNow.AddHours(24)
        });
        await db.SaveChangesAsync(ct);
        return Results.Content(json, "application/problem+json", System.Text.Encoding.UTF8, status);
    }

    private static async Task<IResult> MyLetters(
        AppDbContext db, ClaimsPrincipal principal, int? page, int? pageSize, CancellationToken ct)
    {
        var driver = await CurrentDriver(db, principal, ct);
        if (driver is null) return ApiProblems.NotFound();
        var (p, s) = ApiHelpers.Page(page, pageSize);
        var query = db.Letters.AsNoTracking().Where(l => l.DriverId == driver.Id);
        var total = await query.CountAsync(ct);
        var items = await query.OrderByDescending(l => l.IssuedAtUtc)
            .Skip((p - 1) * s).Take(s)
            .Select(l => new { l.Id, l.Subject, l.Language, l.Status, l.IssuedAtUtc })
            .ToListAsync(ct);
        return ApiHelpers.Page(items, p, s, total);
    }

    private static async Task<IResult> MyLetter(
        Guid id, AppDbContext db, ClaimsPrincipal principal, CancellationToken ct)
    {
        var driver = await CurrentDriver(db, principal, ct);
        if (driver is null) return ApiProblems.NotFound();
        var letter = await db.Letters.AsNoTracking()
            .FirstOrDefaultAsync(l => l.Id == id && l.DriverId == driver.Id, ct);
        return letter is null ? ApiProblems.NotFound() : Results.Ok(letter);
    }

    private static async Task<Driver?> CurrentDriver(
        AppDbContext db, ClaimsPrincipal principal, CancellationToken ct)
    {
        var email = principal.FindFirstValue(ClaimTypes.Email);
        return await db.Drivers.FirstOrDefaultAsync(d => d.Email == email, ct);
    }

    private static object TripState(Trip trip) => new
    {
        trip.Id,
        trip.Reference,
        trip.Status,
        trip.PlannedStartUtc,
        trip.StartedAtUtc,
        trip.CompletedAtUtc
    };
}
