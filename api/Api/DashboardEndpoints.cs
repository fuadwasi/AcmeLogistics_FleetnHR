using Acme.Api.Application;
using Acme.Api.Domain;
using Acme.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace Acme.Api.Api;

public static class DashboardEndpoints
{
    public static void Map(WebApplication app)
    {
        app.MapGet("/api/v1/dashboard/summary", Summary).RequireAuthorization("Staff");
    }

    private static async Task<IResult> Summary(AppDbContext db, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var documents = await db.Documents.AsNoTracking().Where(d => d.IsActive).ToListAsync(ct);
        var drivers = await db.Drivers.AsNoTracking().ToDictionaryAsync(d => d.Id, d => d.NameEn, ct);
        var vehicles = await db.Vehicles.AsNoTracking().ToDictionaryAsync(v => v.Id, v => v.Registration, ct);

        var expiring = documents
            .Select(d => new
            {
                d.Id,
                d.DocumentType,
                d.Number,
                d.ExpiryDate,
                owner = d.DriverId is not null
                    ? drivers.GetValueOrDefault(d.DriverId.Value)
                    : vehicles.GetValueOrDefault(d.VehicleId ?? Guid.Empty),
                status = ApiHelpers.DocumentStatus(d, now)
            })
            .Where(d => d.status is "expiring" or "expired")
            .OrderBy(d => d.ExpiryDate)
            .Take(10)
            .ToList();

        var letters = await db.Letters.AsNoTracking().ToListAsync(ct);
        var pending = letters
            .Where(l => l.Status is LetterStatuses.Queued or LetterStatuses.Failed)
            .OrderByDescending(l => l.IssuedAtUtc)
            .Take(5)
            .Select(l => new { l.Id, l.Subject, l.Language, l.Status, l.IssuedAtUtc })
            .ToList();
        var dead = letters
            .Where(l => l.Status == LetterStatuses.DeadLetter)
            .OrderByDescending(l => l.IssuedAtUtc)
            .Take(5)
            .Select(l => new { l.Id, l.Subject, l.Language, l.Status, l.IssuedAtUtc })
            .ToList();

        return Results.Ok(new
        {
            expiringDocuments = expiring,
            pendingLetters = pending,
            deadLetters = dead,
            counts = new
            {
                expiringDocuments = expiring.Count,
                pendingLetters = letters.Count(l => l.Status is LetterStatuses.Queued or LetterStatuses.Failed),
                deadLetters = letters.Count(l => l.Status == LetterStatuses.DeadLetter)
            }
        });
    }
}
