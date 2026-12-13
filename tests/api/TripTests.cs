using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace Acme.ApiTests;

public sealed class TripTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    [Fact]
    public async Task Trip_WhenCreated_AppearsInTheList()
    {
        var client = await ClientFor("fleet@acme.example", "Fleet@12345");
        var reference = $"TRIP-TEST-{Guid.NewGuid():N}"[..20].ToUpperInvariant();
        var start = DateTime.UtcNow.AddHours(2);
        var end = start.AddHours(4);

        var created = await client.PostAsJsonAsync("/api/v1/trips", new
        {
            reference,
            origin = "Dhaka Depot",
            destination = "Chattogram",
            routeNotes = "Via Cumilla; 264 km",
            plannedStartUtc = start,
            plannedEndUtc = end
        });

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var body = await created.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(reference, body.GetProperty("reference").GetString());
        Assert.Equal("planned", body.GetProperty("status").GetString());

        var list = await client.GetFromJsonAsync<JsonElement>("/api/v1/trips?pageSize=100");
        Assert.Contains(list.GetProperty("items").EnumerateArray(),
            trip => trip.GetProperty("reference").GetString() == reference);
    }

    [Fact]
    public async Task Trip_WhenReferenceDuplicated_ReturnsConflict()
    {
        var client = await ClientFor("fleet@acme.example", "Fleet@12345");
        var reference = $"TRIP-DUP-{Guid.NewGuid():N}"[..20].ToUpperInvariant();
        var start = DateTime.UtcNow.AddHours(2);

        var first = await client.PostAsJsonAsync("/api/v1/trips", new
        {
            reference,
            origin = "Dhaka Depot",
            destination = "Chattogram",
            routeNotes = "Via Cumilla; 264 km",
            plannedStartUtc = start,
            plannedEndUtc = start.AddHours(2)
        });
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);

        var second = await client.PostAsJsonAsync("/api/v1/trips", new
        {
            reference,
            origin = "Dhaka Depot",
            destination = "Chattogram",
            routeNotes = "Via Cumilla; 264 km",
            plannedStartUtc = start,
            plannedEndUtc = start.AddHours(2)
        });

        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
    }

    [Fact]
    public async Task Trip_WhenEndBeforeStart_Returns422()
    {
        var client = await ClientFor("fleet@acme.example", "Fleet@12345");
        var start = DateTime.UtcNow.AddHours(2);

        var response = await client.PostAsJsonAsync("/api/v1/trips", new
        {
            reference = "TRIP-BAD-DATE",
            origin = "Dhaka Depot",
            destination = "Chattogram",
            plannedStartUtc = start,
            plannedEndUtc = start.AddHours(-1)
        });

        Assert.Equal(HttpStatusCode.UnprocessableEntity, response.StatusCode);
    }

    [Fact]
    public async Task Trip_WhenOriginMissing_Returns422()
    {
        var client = await ClientFor("fleet@acme.example", "Fleet@12345");
        var start = DateTime.UtcNow.AddHours(2);

        var response = await client.PostAsJsonAsync("/api/v1/trips", new
        {
            reference = "TRIP-NO-ROUTE",
            destination = "Chattogram",
            plannedStartUtc = start,
            plannedEndUtc = start.AddHours(2)
        });

        Assert.Equal(HttpStatusCode.UnprocessableEntity, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(body.GetProperty("errors").TryGetProperty("origin", out _));
    }

    [Fact]
    public async Task Trip_WhenCompanyAdminCreates_IsRefused()
    {
        var client = await ClientFor("company@acme.example", "Company@12345");
        var response = await client.PostAsJsonAsync("/api/v1/trips", new
        {
            reference = "TRIP-NOPE",
            origin = "Dhaka Depot",
            destination = "Chattogram",
            plannedStartUtc = DateTime.UtcNow.AddHours(1),
            plannedEndUtc = DateTime.UtcNow.AddHours(3)
        });

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task TripDetail_AfterAssignment_ShowsDriverVehicleAndEligibility()
    {
        var client = await ClientFor("fleet@acme.example", "Fleet@12345");
        var options = await client.GetFromJsonAsync<JsonElement>("/api/v1/dispatch/options");
        var driver = options.GetProperty("drivers").EnumerateArray()
            .First(d => d.GetProperty("eligible").GetBoolean());
        var vehicle = options.GetProperty("vehicles").EnumerateArray()
            .First(v => v.GetProperty("eligible").GetBoolean());
        var start = DateTime.UtcNow.AddHours(6);

        var created = await client.PostAsJsonAsync("/api/v1/trips", new
        {
            reference = $"TRIP-DETAIL-{Guid.NewGuid():N}"[..20].ToUpperInvariant(),
            origin = "Dhaka Depot",
            destination = "Chattogram",
            routeNotes = "Via Cumilla; 264 km",
            plannedStartUtc = start,
            plannedEndUtc = start.AddHours(2)
        });
        var trip = await created.Content.ReadFromJsonAsync<JsonElement>();
        var tripId = trip.GetProperty("id").GetGuid();

        var assignment = await client.PostAsJsonAsync("/api/v1/assignments", new
        {
            tripId,
            driverId = driver.GetProperty("id").GetGuid(),
            vehicleId = vehicle.GetProperty("id").GetGuid()
        });
        Assert.Equal(HttpStatusCode.Created, assignment.StatusCode);

        var detail = await client.GetFromJsonAsync<JsonElement>($"/api/v1/trips/{tripId}");
        Assert.Equal("Dhaka Depot", detail.GetProperty("origin").GetString());
        Assert.Equal("Chattogram", detail.GetProperty("destination").GetString());
        Assert.Equal("Via Cumilla; 264 km", detail.GetProperty("routeNotes").GetString());
        var assigned = detail.GetProperty("assignment");
        Assert.Equal(JsonValueKind.Object, assigned.ValueKind);
        Assert.Equal(driver.GetProperty("nameEn").GetString(), assigned.GetProperty("driverName").GetString());
        Assert.Equal(vehicle.GetProperty("registration").GetString(),
            assigned.GetProperty("vehicleRegistration").GetString());
        Assert.True(assigned.GetProperty("eligibility").TryGetProperty("isEligible", out var isEligible));
        Assert.True(isEligible.GetBoolean());
    }

    [Fact]
    public async Task TripDetail_WhenCompanyAdminReads_IsAllowed()
    {
        var fleet = await ClientFor("fleet@acme.example", "Fleet@12345");
        var list = await fleet.GetFromJsonAsync<JsonElement>("/api/v1/trips?pageSize=1");
        var tripId = list.GetProperty("items")[0].GetProperty("id").GetGuid();

        var company = await ClientFor("company@acme.example", "Company@12345");
        Assert.Equal(HttpStatusCode.OK, (await company.GetAsync($"/api/v1/trips/{tripId}")).StatusCode);

        var hr = await ClientFor("hr@acme.example", "Hr@12345");
        Assert.Equal(HttpStatusCode.OK, (await hr.GetAsync($"/api/v1/trips/{tripId}")).StatusCode);
    }

    [Fact]
    public async Task Options_WhenLicenceExpired_HidesTheDriver()
    {
        var client = await ClientFor("fleet@acme.example", "Fleet@12345");
        var code = $"D-EXP-{Guid.NewGuid():N}"[..12].ToUpperInvariant();
        var driver = await client.PostAsJsonAsync("/api/v1/drivers", new
        {
            code,
            nameEn = "Expired Licence Driver",
            nameBn = "মেয়াদোত্তীর্ণ ড্রাইভার",
            phone = "+8801700000111",
            email = $"{code.ToLowerInvariant()}@acme.example",
            licenceNumber = $"LIC-{code}",
            preferredLanguage = "en"
        });
        Assert.Equal(HttpStatusCode.Created, driver.StatusCode);
        var driverBody = await driver.Content.ReadFromJsonAsync<JsonElement>();
        var driverId = driverBody.GetProperty("id").GetGuid();

        var document = await client.PostAsJsonAsync("/api/v1/documents", new
        {
            driverId,
            documentType = "licence",
            number = $"LIC-EXP-{code}",
            issueDate = "2024-01-01",
            expiryDate = "2024-12-31"
        });
        Assert.Equal(HttpStatusCode.Created, document.StatusCode);

        var options = await client.GetFromJsonAsync<JsonElement>("/api/v1/dispatch/options");
        var option = options.GetProperty("drivers").EnumerateArray()
            .First(d => d.GetProperty("id").GetGuid() == driverId);

        Assert.False(option.GetProperty("eligible").GetBoolean());
        Assert.Equal("expired", option.GetProperty("licenceStatus").GetString());
        Assert.True(options.GetProperty("driversHidden").GetInt32() >= 1);
    }

    [Fact]
    public async Task Options_WhenRegistrationExpired_HidesTheVehicle()
    {
        var client = await ClientFor("fleet@acme.example", "Fleet@12345");
        var registration = $"EXP-{Guid.NewGuid():N}"[..14].ToUpperInvariant();
        var vehicle = await client.PostAsJsonAsync("/api/v1/vehicles", new
        {
            registration,
            make = "Volvo",
            model = "FH",
            year = 2024
        });
        var vehicleBody = await vehicle.Content.ReadFromJsonAsync<JsonElement>();
        var vehicleId = vehicleBody.GetProperty("id").GetGuid();

        var registrationDoc = await client.PostAsJsonAsync("/api/v1/documents", new
        {
            vehicleId,
            documentType = "registration",
            number = $"REG-EXP-{registration}",
            issueDate = "2024-01-01",
            expiryDate = "2024-12-31"
        });
        Assert.Equal(HttpStatusCode.Created, registrationDoc.StatusCode);

        var insurance = await client.PostAsJsonAsync("/api/v1/documents", new
        {
            vehicleId,
            documentType = "insurance",
            number = $"INS-EXP-{registration}",
            issueDate = "2024-01-01",
            expiryDate = "2024-12-31"
        });
        Assert.Equal(HttpStatusCode.Created, insurance.StatusCode);

        var options = await client.GetFromJsonAsync<JsonElement>("/api/v1/dispatch/options");
        var option = options.GetProperty("vehicles").EnumerateArray()
            .First(v => v.GetProperty("id").GetGuid() == vehicleId);

        Assert.False(option.GetProperty("eligible").GetBoolean());
        Assert.Equal("expired", option.GetProperty("registrationStatus").GetString());
        Assert.True(options.GetProperty("vehiclesHidden").GetInt32() >= 1);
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
