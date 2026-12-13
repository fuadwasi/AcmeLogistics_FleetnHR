using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Acme.Api.Domain;
using Acme.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Acme.ApiTests;

public sealed class IdempotencyTests
{
    [Fact]
    public async Task TripStart_WhenSameKeyRepeated_ReturnsOriginalResponse()
    {
        using var factory = new ApiFactory();
        var client = factory.CreateClient();
        var tripId = await PrepareAssignableTrip(factory, client);

        var driverToken = await Login(client, "driver@acme.example", "Driver@12345");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", driverToken);
        client.DefaultRequestHeaders.Add("Idempotency-Key", "retry-key-0001");

        var body = new { clientRecordedAt = "2026-12-13T10:00:00Z" };
        var first = await client.PostAsJsonAsync($"/api/mobile/v1/trips/{tripId}/start", body);
        var firstText = await first.Content.ReadAsStringAsync();
        Assert.Equal(HttpStatusCode.OK, first.StatusCode);

        client.DefaultRequestHeaders.Remove("Idempotency-Key");
        client.DefaultRequestHeaders.Add("Idempotency-Key", "retry-key-0001");
        var second = await client.PostAsJsonAsync($"/api/mobile/v1/trips/{tripId}/start", body);
        var secondText = await second.Content.ReadAsStringAsync();

        Assert.Equal(HttpStatusCode.OK, second.StatusCode);
        Assert.Equal(firstText, secondText);
    }

    [Fact]
    public async Task TripStart_WhenSameKeyDifferentBody_ReturnsConflict()
    {
        using var factory = new ApiFactory();
        var client = factory.CreateClient();
        var tripId = await PrepareAssignableTrip(factory, client);

        var driverToken = await Login(client, "driver@acme.example", "Driver@12345");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", driverToken);
        client.DefaultRequestHeaders.Add("Idempotency-Key", "retry-key-0002");

        var first = await client.PostAsJsonAsync($"/api/mobile/v1/trips/{tripId}/start", new
        {
            clientRecordedAt = "2026-12-13T10:00:00Z"
        });
        Assert.Equal(HttpStatusCode.OK, first.StatusCode);

        client.DefaultRequestHeaders.Remove("Idempotency-Key");
        client.DefaultRequestHeaders.Add("Idempotency-Key", "retry-key-0002");
        var second = await client.PostAsJsonAsync($"/api/mobile/v1/trips/{tripId}/start", new
        {
            clientRecordedAt = "2026-12-13T11:00:00Z"
        });

        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
    }

    [Fact]
    public async Task TripStart_WhenKeyMissing_ReturnsBadRequest()
    {
        using var factory = new ApiFactory();
        var client = factory.CreateClient();
        var tripId = await PrepareAssignableTrip(factory, client);
        var driverToken = await Login(client, "driver@acme.example", "Driver@12345");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", driverToken);

        var response = await client.PostAsJsonAsync($"/api/mobile/v1/trips/{tripId}/start", new
        {
            clientRecordedAt = "2026-12-13T10:00:00Z"
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    private async Task<Guid> PrepareAssignableTrip(ApiFactory factory, HttpClient client)
    {
        Guid tripId;
        Guid driverId;
        Guid vehicleId;
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var tenant = await db.Tenants.IgnoreQueryFilters().FirstAsync(t => t.Code == "ACME");
            tripId = await db.Trips.IgnoreQueryFilters()
                .Where(t => t.TenantId == tenant.Id)
                .Select(t => t.Id)
                .FirstAsync();
            driverId = await db.Drivers.IgnoreQueryFilters()
                .Where(d => d.TenantId == tenant.Id && d.Email == "driver@acme.example")
                .Select(d => d.Id)
                .FirstAsync();
            vehicleId = await db.Vehicles.IgnoreQueryFilters()
                .Where(v => v.TenantId == tenant.Id)
                .Select(v => v.Id)
                .FirstAsync();

            var today = DhakaClock.TodayDhaka;
            var docs = await db.Documents.IgnoreQueryFilters()
                .Where(d => d.TenantId == tenant.Id &&
                            ((d.DriverId == driverId && d.DocumentType == DocumentTypes.Licence) ||
                             (d.VehicleId == vehicleId && d.DocumentType == DocumentTypes.Registration) ||
                             (d.VehicleId == vehicleId && d.DocumentType == DocumentTypes.Insurance)))
                .ToListAsync();
            foreach (var doc in docs)
            {
                doc.IssueDate = today.AddYears(-1);
                doc.ExpiryDate = today.AddYears(1);
                doc.IsActive = true;
            }

            await db.SaveChangesAsync();
        }

        var fleetToken = await Login(client, "fleet@acme.example", "Fleet@12345");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", fleetToken);
        var assignment = await client.PostAsJsonAsync("/api/v1/assignments", new
        {
            tripId,
            driverId,
            vehicleId,
            plannedStartUtc = DateTime.UtcNow.AddHours(1)
        });
        Assert.Equal(HttpStatusCode.Created, assignment.StatusCode);
        return tripId;
    }

    private static async Task<string> Login(HttpClient client, string email, string password)
    {
        var response = await client.PostAsJsonAsync("/api/v1/auth/login", new
        {
            tenantCode = "ACME",
            email,
            password
        });
        response.EnsureSuccessStatusCode();
        var body = await response.Content.ReadFromJsonAsync<LoginResponse>();
        return body!.AccessToken;
    }

    private sealed record LoginResponse(string AccessToken, string RefreshToken, int ExpiresIn);
}
