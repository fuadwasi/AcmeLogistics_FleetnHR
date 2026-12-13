using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Acme.Api.Domain;
using Acme.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Acme.ApiTests;

public sealed class AccessControlTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    [Fact]
    public async Task Guests_WhenCallingStaffEndpoints_Get401()
    {
        var client = factory.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/v1/users")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/v1/vehicles")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/v1/letters")).StatusCode);
    }

    [Fact]
    public async Task CompanyAdmin_WhenCreatingPlatformAdmin_IsRefused()
    {
        var client = await ClientFor("company@acme.example", "Company@12345");
        var response = await client.PostAsJsonAsync("/api/v1/users", new
        {
            name = "Escalated User",
            email = $"escalate-{Guid.NewGuid():N}@acme.example",
            role = Roles.PlatformAdmin,
            password = "Test@12345"
        });

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("ROLE_NOT_GRANTABLE", body.GetProperty("code").GetString());
    }

    [Fact]
    public async Task CompanyAdmin_WhenPromotingToPlatformAdmin_IsRefused()
    {
        var client = await ClientFor("company@acme.example", "Company@12345");
        var email = $"promote-{Guid.NewGuid():N}@acme.example";
        var created = await client.PostAsJsonAsync("/api/v1/users", new
        {
            name = "Fleet Candidate",
            email,
            role = Roles.FleetManager,
            password = "Test@12345"
        });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var user = await created.Content.ReadFromJsonAsync<JsonElement>();
        var id = user.GetProperty("id").GetGuid();

        var promoted = await client.PutAsJsonAsync($"/api/v1/users/{id}", new { role = Roles.PlatformAdmin });
        Assert.Equal(HttpStatusCode.Forbidden, promoted.StatusCode);
    }

    [Fact]
    public async Task CompanyAdmin_WhenListingUsers_DoesNotSeePlatformAdmin()
    {
        var client = await ClientFor("company@acme.example", "Company@12345");
        var list = await client.GetFromJsonAsync<JsonElement>("/api/v1/users?pageSize=50");
        var roles = list.GetProperty("items").EnumerateArray()
            .Select(u => u.GetProperty("role").GetString())
            .ToList();

        Assert.DoesNotContain(Roles.PlatformAdmin, roles);
    }

    [Fact]
    public async Task CompanyAdmin_WhenReadingPlatformAdminById_Gets404()
    {
        Guid platformUserId;
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            platformUserId = await db.Users.IgnoreQueryFilters()
                .Where(u => u.Role == Roles.PlatformAdmin)
                .Select(u => u.Id)
                .FirstAsync();
        }

        var client = await ClientFor("company@acme.example", "Company@12345");
        var response = await client.GetAsync($"/api/v1/users/{platformUserId}");
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task FleetManager_WhenListingUsers_IsRefused()
    {
        var client = await ClientFor("fleet@acme.example", "Fleet@12345");
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/v1/users")).StatusCode);
    }

    [Fact]
    public async Task CompanyAdmin_WhenReadingVehicles_IsRefused()
    {
        var client = await ClientFor("company@acme.example", "Company@12345");
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/v1/vehicles")).StatusCode);
    }

    [Fact]
    public async Task HrOfficer_WhenReadingAssignments_IsRefusedButTripsAreReadable()
    {
        var client = await ClientFor("hr@acme.example", "Hr@12345");
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/v1/assignments")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/v1/trips")).StatusCode);
    }

    [Fact]
    public async Task Driver_WhenReadingFleetData_IsRefused()
    {
        var client = await ClientFor("driver@acme.example", "Driver@12345");
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/v1/drivers")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/v1/documents")).StatusCode);
    }

    [Fact]
    public async Task UpdateVehicle_WhenFieldsMissing_Returns422()
    {
        var client = await ClientFor("fleet@acme.example", "Fleet@12345");
        var registration = $"ACL-{Guid.NewGuid():N}"[..16];
        var created = await client.PostAsJsonAsync("/api/v1/vehicles", new
        {
            registration,
            make = "Volvo",
            model = "FH",
            year = 2024
        });
        var vehicle = await created.Content.ReadFromJsonAsync<JsonElement>();
        var id = vehicle.GetProperty("id").GetGuid();

        var response = await client.PutAsJsonAsync($"/api/v1/vehicles/{id}", new
        {
            registration = (string?)null,
            make = "Volvo",
            model = "FH",
            year = 2024
        });

        Assert.Equal(HttpStatusCode.UnprocessableEntity, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(body.GetProperty("errors").TryGetProperty("registration", out _));
    }

    [Fact]
    public async Task CreateDocument_WhenNumberMissing_Returns422()
    {
        var client = await ClientFor("fleet@acme.example", "Fleet@12345");
        var drivers = await client.GetFromJsonAsync<JsonElement>("/api/v1/drivers?pageSize=1");
        var driverId = drivers.GetProperty("items")[0].GetProperty("id").GetGuid();
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        var response = await client.PostAsJsonAsync("/api/v1/documents", new
        {
            driverId,
            documentType = "licence",
            number = "",
            issueDate = today.AddYears(-1).ToString("yyyy-MM-dd"),
            expiryDate = today.AddYears(1).ToString("yyyy-MM-dd")
        });

        Assert.Equal(HttpStatusCode.UnprocessableEntity, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(body.GetProperty("errors").TryGetProperty("number", out _));
    }

    [Fact]
    public async Task Documents_WhenListed_IncludeOwnerLabel()
    {
        var client = await ClientFor("company@acme.example", "Company@12345");
        var list = await client.GetFromJsonAsync<JsonElement>("/api/v1/documents?pageSize=5");
        var items = list.GetProperty("items").EnumerateArray().ToList();
        Assert.NotEmpty(items);
        Assert.All(items, item =>
            Assert.False(string.IsNullOrWhiteSpace(item.GetProperty("owner").GetString())));
    }

    [Fact]
    public async Task Vehicle_WhenOtherTenant_Returns404()
    {
        Guid foreignVehicleId;
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var acme = await db.Tenants.IgnoreQueryFilters().FirstAsync(t => t.Code == "ACME");
            foreignVehicleId = await db.Vehicles.IgnoreQueryFilters()
                .Where(v => v.TenantId != acme.Id)
                .Select(v => v.Id)
                .FirstAsync();
        }

        var client = await ClientFor("fleet@acme.example", "Fleet@12345");
        var response = await client.GetAsync($"/api/v1/vehicles/{foreignVehicleId}");
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    private async Task<HttpClient> ClientFor(string email, string password)
    {
        var client = factory.CreateClient();
        var response = await client.PostAsJsonAsync("/api/v1/auth/login", new
        {
            tenantCode = "ACME",
            email,
            password
        });
        response.EnsureSuccessStatusCode();
        var body = await response.Content.ReadFromJsonAsync<LoginResponse>();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", body!.AccessToken);
        return client;
    }

    private sealed record LoginResponse(string AccessToken, string RefreshToken, int ExpiresIn);
}
