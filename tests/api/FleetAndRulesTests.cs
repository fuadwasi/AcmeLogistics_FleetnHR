using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Acme.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Acme.ApiTests;

public sealed class FleetAndRulesTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    [Fact]
    public async Task Vehicle_WhenCreated_IsScopedToCallerTenant()
    {
        var client = await FleetClient();
        var registration = $"TEST-{Guid.NewGuid():N}"[..16];
        var response = await client.PostAsJsonAsync("/api/v1/vehicles", new
        {
            registration,
            make = "Volvo",
            model = "FH",
            year = 2024
        });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        var list = await client.GetFromJsonAsync<JsonElement>($"/api/v1/vehicles?q={registration}");
        Assert.True(list.GetProperty("total").GetInt32() >= 1);
    }

    [Fact]
    public async Task Driver_WhenPreferredLanguageMissing_Returns422()
    {
        var client = await FleetClient();
        var response = await client.PostAsJsonAsync("/api/v1/drivers", new
        {
            code = $"D-{Guid.NewGuid():N}"[..12],
            nameEn = "Test Driver",
            nameBn = "টেস্ট ড্রাইভার",
            phone = "+8801700000000",
            email = "test@example.com",
            licenceNumber = $"LIC-{Guid.NewGuid():N}"[..12],
            preferredLanguage = "fr"
        });
        Assert.Equal(HttpStatusCode.UnprocessableEntity, response.StatusCode);
    }

    [Fact]
    public async Task Document_WhenIssueDateFuture_Returns422()
    {
        var client = await FleetClient();
        var drivers = await client.GetFromJsonAsync<JsonElement>("/api/v1/drivers?pageSize=1");
        var driverId = drivers.GetProperty("items")[0].GetProperty("id").GetGuid();

        var response = await client.PostAsJsonAsync("/api/v1/documents", new
        {
            driverId,
            documentType = "licence",
            number = $"LIC-{Guid.NewGuid():N}"[..12],
            issueDate = "2027-01-01",
            expiryDate = "2028-01-01"
        });
        Assert.Equal(HttpStatusCode.UnprocessableEntity, response.StatusCode);
    }

    [Fact]
    public async Task Rule_WhenDraftInvalid_ReturnsAllErrorsAtOnce()
    {
        var client = await HrClient();
        var created = await client.PostAsJsonAsync("/api/v1/rules", new
        {
            name = $"Invalid rule {Guid.NewGuid():N}",
            eventType = "insurance_expiry",
            documentType = "insurance",
            direction = "before",
            offsetDays = 999,
            coolDownDays = 0,
            templateCode = "DOES_NOT_EXIST",
            recipientRoles = "driver,unknown_role"
        });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var rule = await created.Content.ReadFromJsonAsync<JsonElement>();
        var ruleId = rule.GetProperty("id").GetGuid();

        var validation = await client.PostAsync($"/api/v1/rules/{ruleId}/validate", null);
        Assert.Equal(HttpStatusCode.OK, validation.StatusCode);
        var body = await validation.Content.ReadFromJsonAsync<JsonElement>();
        Assert.False(body.GetProperty("valid").GetBoolean());
        Assert.True(body.GetProperty("errors").GetArrayLength() >= 3);
    }

    [Fact]
    public async Task RulePublish_WhenConflictKeyExists_ReturnsConflict()
    {
        var client = await HrClient();
        var created = await client.PostAsJsonAsync("/api/v1/rules", new
        {
            name = $"Conflict rule {Guid.NewGuid():N}",
            eventType = "insurance_expiry",
            documentType = "insurance",
            direction = "before",
            offsetDays = 14,
            coolDownDays = 30,
            templateCode = "INSURANCE_WARNING",
            recipientRoles = "driver,fleet_manager"
        });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var rule = await created.Content.ReadFromJsonAsync<JsonElement>();
        var ruleId = rule.GetProperty("id").GetGuid();

        var publish = await client.PostAsync($"/api/v1/rules/{ruleId}/publish", null);
        Assert.Equal(HttpStatusCode.Conflict, publish.StatusCode);
    }

    [Fact]
    public async Task DryRun_WhenRun_WritesNoLetter()
    {
        var client = await HrClient();
        int before;
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            before = await db.Letters.IgnoreQueryFilters().CountAsync();
        }

        var rules = await client.GetFromJsonAsync<JsonElement>("/api/v1/rules?pageSize=10");
        var published = rules.GetProperty("items").EnumerateArray()
            .First(r => r.GetProperty("status").GetString() == "published");
        var ruleId = published.GetProperty("id").GetGuid();

        var dryRun = await client.PostAsJsonAsync($"/api/v1/rules/{ruleId}/dry-run", new
        {
            from = DateTime.UtcNow.ToString("yyyy-MM-dd"),
            to = DateTime.UtcNow.AddDays(60).ToString("yyyy-MM-dd")
        });
        Assert.Equal(HttpStatusCode.OK, dryRun.StatusCode);

        using var verifyScope = factory.Services.CreateScope();
        var verifyDb = verifyScope.ServiceProvider.GetRequiredService<AppDbContext>();
        var after = await verifyDb.Letters.IgnoreQueryFilters().CountAsync();
        Assert.Equal(before, after);
    }

    [Fact]
    public async Task Letters_WhenListed_ArePaged()
    {
        var client = await HrClient();
        var response = await client.GetAsync("/api/v1/letters?page=1&pageSize=5");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(1, body.GetProperty("page").GetInt32());
        Assert.Equal(5, body.GetProperty("pageSize").GetInt32());
    }

    [Fact]
    public async Task Audit_WhenCompanyAdminQueries_ReturnsPaged()
    {
        var client = await CompanyClient();
        var response = await client.GetAsync("/api/v1/audit?page=1&pageSize=5");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Eligibility_WhenCalled_ReturnsDecision()
    {
        var client = await FleetClient();
        var drivers = await client.GetFromJsonAsync<JsonElement>("/api/v1/drivers?pageSize=1");
        var vehicles = await client.GetFromJsonAsync<JsonElement>("/api/v1/vehicles?pageSize=1");
        var driverId = drivers.GetProperty("items")[0].GetProperty("id").GetGuid();
        var vehicleId = vehicles.GetProperty("items")[0].GetProperty("id").GetGuid();

        var response = await client.GetAsync($"/api/v1/eligibility?driverId={driverId}&vehicleId={vehicleId}");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(body.TryGetProperty("isEligible", out _));
    }

    [Fact]
    public async Task MobileDay_WhenCalled_ReturnsPayload()
    {
        var client = factory.CreateClient();
        var token = await Login(client, "driver@acme.example", "Driver@12345");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var response = await client.GetAsync("/api/mobile/v1/me/day");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(body.TryGetProperty("dhakaDate", out _));
        Assert.True(body.TryGetProperty("driver", out _));
    }

    [Fact]
    public async Task Templates_WhenListed_ReturnsPaged()
    {
        var client = await HrClient();
        var response = await client.GetAsync("/api/v1/templates?page=1&pageSize=5");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(5, body.GetProperty("pageSize").GetInt32());
    }

    [Fact]
    public async Task Users_WhenUpdated_Reactivates()
    {
        var client = await CompanyClient();
        var email = $"user-{Guid.NewGuid():N}@acme.example";
        var created = await client.PostAsJsonAsync("/api/v1/users", new
        {
            email,
            password = "Test@12345",
            role = "fleet_manager",
            name = "Test User"
        });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var user = await created.Content.ReadFromJsonAsync<JsonElement>();
        var userId = user.GetProperty("id").GetGuid();

        var deactivate = await client.PutAsJsonAsync($"/api/v1/users/{userId}", new { isActive = false });
        Assert.Equal(HttpStatusCode.OK, deactivate.StatusCode);
        var reactivate = await client.PutAsJsonAsync($"/api/v1/users/{userId}", new { isActive = true, name = "Reactivated User" });
        Assert.Equal(HttpStatusCode.OK, reactivate.StatusCode);
        var body = await reactivate.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(body.GetProperty("isActive").GetBoolean());
    }

    [Fact]
    public async Task Documents_WhenRecorded_BecomesActive()
    {
        var client = await FleetClient();
        var drivers = await client.GetFromJsonAsync<JsonElement>("/api/v1/drivers?pageSize=1");
        var driverId = drivers.GetProperty("items")[0].GetProperty("id").GetGuid();
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        var response = await client.PostAsJsonAsync("/api/v1/documents", new
        {
            driverId,
            documentType = "licence",
            number = $"LIC-{Guid.NewGuid():N}"[..16],
            issueDate = today.AddYears(-1).ToString("yyyy-MM-dd"),
            expiryDate = today.AddYears(1).ToString("yyyy-MM-dd")
        });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(body.GetProperty("isActive").GetBoolean());
    }

    [Fact]
    public async Task Vehicles_WhenUpdated_ChangesFields()
    {
        var client = await FleetClient();
        var registration = $"UPD-{Guid.NewGuid():N}"[..16];
        var created = await client.PostAsJsonAsync("/api/v1/vehicles", new
        {
            registration,
            make = "Volvo",
            model = "FH",
            year = 2024
        });
        var vehicle = await created.Content.ReadFromJsonAsync<JsonElement>();
        var id = vehicle.GetProperty("id").GetGuid();

        var updated = await client.PutAsJsonAsync($"/api/v1/vehicles/{id}", new
        {
            registration,
            make = "Scania",
            model = "R",
            year = 2025,
            isActive = true
        });
        Assert.Equal(HttpStatusCode.OK, updated.StatusCode);
        var body = await updated.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("Scania", body.GetProperty("make").GetString());
    }

    [Fact]
    public async Task Drivers_WhenCreated_BecomesActive()
    {
        var client = await FleetClient();
        var code = $"D-{Guid.NewGuid():N}"[..12];
        var response = await client.PostAsJsonAsync("/api/v1/drivers", new
        {
            code,
            nameEn = "New Driver",
            nameBn = "নতুন ড্রাইভার",
            phone = "+8801700000001",
            email = "new.driver@example.com",
            licenceNumber = $"LIC-{Guid.NewGuid():N}"[..12],
            preferredLanguage = "bn"
        });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(body.GetProperty("isActive").GetBoolean());
    }

    [Fact]
    public async Task Users_WhenCreatedAndDeactivated_KeepsHistory()
    {
        var client = await CompanyClient();
        var email = $"leaver-{Guid.NewGuid():N}@acme.example";
        var created = await client.PostAsJsonAsync("/api/v1/users", new
        {
            email,
            password = "Test@12345",
            role = "fleet_manager",
            name = "Leaver"
        });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var user = await created.Content.ReadFromJsonAsync<JsonElement>();
        var id = user.GetProperty("id").GetGuid();

        var deleted = await client.DeleteAsync($"/api/v1/users/{id}");
        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        var read = await client.GetAsync($"/api/v1/users/{id}");
        Assert.Equal(HttpStatusCode.OK, read.StatusCode);
        var body = await read.Content.ReadFromJsonAsync<JsonElement>();
        Assert.False(body.GetProperty("isActive").GetBoolean());
    }

    [Fact]
    public async Task Rules_WhenCreatedPublishedAndDisabled_Succeeds()
    {
        var client = await HrClient();
        var code = $"TPL-{Guid.NewGuid():N}"[..16];
        foreach (var language in new[] { "en", "bn" })
        {
            var template = await client.PostAsJsonAsync("/api/v1/templates", new
            {
                code,
                language,
                subjectTemplate = "Subject",
                bodyTemplate = "Dear {{DriverName}}"
            });
            Assert.Equal(HttpStatusCode.Created, template.StatusCode);
            var templateBody = await template.Content.ReadFromJsonAsync<JsonElement>();
            var templateId = templateBody.GetProperty("id").GetGuid();
            var approve = await client.PostAsync($"/api/v1/templates/{templateId}/approve", null);
            Assert.Equal(HttpStatusCode.OK, approve.StatusCode);
        }

        var created = await client.PostAsJsonAsync("/api/v1/rules", new
        {
            name = $"Unique rule {Guid.NewGuid():N}",
            eventType = "insurance_expiry",
            documentType = "insurance",
            direction = "before",
            offsetDays = 14,
            coolDownDays = 30,
            templateCode = code,
            recipientRoles = "driver"
        });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var rule = await created.Content.ReadFromJsonAsync<JsonElement>();
        var ruleId = rule.GetProperty("id").GetGuid();

        var publish = await client.PostAsync($"/api/v1/rules/{ruleId}/publish", null);
        Assert.Equal(HttpStatusCode.OK, publish.StatusCode);
        var disable = await client.PostAsJsonAsync($"/api/v1/rules/{ruleId}/disable", new { reason = "superseded by policy" });
        Assert.Equal(HttpStatusCode.OK, disable.StatusCode);
    }

    [Fact]
    public async Task AssignmentsAndTrips_WhenListed_ReturnPaged()
    {
        var client = await FleetClient();
        var assignments = await client.GetAsync("/api/v1/assignments?page=1&pageSize=5");
        var trips = await client.GetAsync("/api/v1/trips?page=1&pageSize=5");
        Assert.Equal(HttpStatusCode.OK, assignments.StatusCode);
        Assert.Equal(HttpStatusCode.OK, trips.StatusCode);
    }

    [Fact]
    public async Task Vehicles_WhenReadById_ReturnsVehicle()
    {
        var client = await FleetClient();
        var registration = $"GET-{Guid.NewGuid():N}"[..16];
        var created = await client.PostAsJsonAsync("/api/v1/vehicles", new
        {
            registration,
            make = "Volvo",
            model = "FH",
            year = 2024
        });
        var vehicle = await created.Content.ReadFromJsonAsync<JsonElement>();
        var id = vehicle.GetProperty("id").GetGuid();

        var response = await client.GetAsync($"/api/v1/vehicles/{id}");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(registration, body.GetProperty("registration").GetString());
    }

    [Fact]
    public async Task Drivers_WhenReadById_ReturnsDriver()
    {
        var client = await FleetClient();
        var list = await client.GetFromJsonAsync<JsonElement>("/api/v1/drivers?pageSize=1");
        var id = list.GetProperty("items")[0].GetProperty("id").GetGuid();
        var response = await client.GetAsync($"/api/v1/drivers/{id}");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task PlatformAdmin_WhenListsTenants_ReturnsAll()
    {
        var client = factory.CreateClient();
        var token = await Login(client, "admin@acme.example", "Admin@12345");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        var response = await client.GetAsync("/api/v1/tenants");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(body.GetArrayLength() >= 3);
    }

    [Fact]
    public async Task MobileLetters_WhenCalled_ReturnsPaged()
    {
        var client = factory.CreateClient();
        var token = await Login(client, "driver@acme.example", "Driver@12345");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        var response = await client.GetAsync("/api/mobile/v1/me/letters");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Users_WhenReadById_ReturnsUser()
    {
        var client = await CompanyClient();
        var list = await client.GetFromJsonAsync<JsonElement>("/api/v1/users?pageSize=1");
        var id = list.GetProperty("items")[0].GetProperty("id").GetGuid();
        var response = await client.GetAsync($"/api/v1/users/{id}");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Rules_WhenReadById_ReturnsRule()
    {
        var client = await HrClient();
        var list = await client.GetFromJsonAsync<JsonElement>("/api/v1/rules?pageSize=1");
        var id = list.GetProperty("items")[0].GetProperty("id").GetGuid();
        var response = await client.GetAsync($"/api/v1/rules/{id}");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Documents_WhenReadById_ReturnsDocument()
    {
        var client = await FleetClient();
        var list = await client.GetFromJsonAsync<JsonElement>("/api/v1/documents?pageSize=1");
        var id = list.GetProperty("items")[0].GetProperty("id").GetGuid();
        var response = await client.GetAsync($"/api/v1/documents/{id}");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    private async Task<HttpClient> FleetClient()
    {
        var client = factory.CreateClient();
        var token = await Login(client, "fleet@acme.example", "Fleet@12345");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    private async Task<HttpClient> HrClient()
    {
        var client = factory.CreateClient();
        var token = await Login(client, "hr@acme.example", "Hr@12345");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    private async Task<HttpClient> CompanyClient()
    {
        var client = factory.CreateClient();
        var token = await Login(client, "company@acme.example", "Company@12345");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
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
