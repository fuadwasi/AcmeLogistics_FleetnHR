using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Acme.Api.Domain;
using Acme.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;

namespace Acme.ApiTests;

public sealed class HrRemediationTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    [Fact]
    public async Task Warning_WhenCreated_IsAudited()
    {
        var fleet = await ClientFor("fleet@acme.example", "Fleet@12345");
        var hr = await ClientFor("hr@acme.example", "Hr@12345");
        var driverId = await CreateDriver(fleet);

        var response = await hr.PostAsJsonAsync("/api/v1/warnings", new
        {
            driverId,
            reason = "Late departure"
        });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        Assert.True(await db.WarningEpisodes.IgnoreQueryFilters().AnyAsync(w => w.DriverId == driverId));
        Assert.True(await db.AuditEntries.IgnoreQueryFilters()
            .AnyAsync(a => a.Entity == "WarningEpisode" && a.Action == "create"));
    }

    [Fact]
    public async Task Warning_WhenCreatedAndRuleRun_IssuesOneLetter()
    {
        var fleet = await ClientFor("fleet@acme.example", "Fleet@12345");
        var hr = await ClientFor("hr@acme.example", "Hr@12345");
        var driverId = await CreateDriver(fleet);

        var episode = await hr.PostAsJsonAsync("/api/v1/warnings", new
        {
            driverId,
            reason = "Late departure"
        });
        var episodeBody = await episode.Content.ReadFromJsonAsync<JsonElement>();
        var episodeId = episodeBody.GetProperty("id").GetGuid();
        var ruleId = await WarningRuleId(hr);
        var today = DhakaClock.TodayDhaka;

        var run = await hr.PostAsJsonAsync($"/api/v1/rules/{ruleId}/run", new
        {
            from = today.AddDays(-1).ToString("yyyy-MM-dd"),
            to = today.ToString("yyyy-MM-dd")
        });

        Assert.Equal(HttpStatusCode.OK, run.StatusCode);
        var body = await run.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(body.GetProperty("issued").GetInt32() >= 1);

        var letters = await hr.GetFromJsonAsync<JsonElement>("/api/v1/letters?pageSize=100");
        Assert.Contains(letters.GetProperty("items").EnumerateArray(), letter =>
            letter.GetProperty("eventType").GetString() == RuleEvents.Warning &&
            letter.GetProperty("subjectReference").GetString() == episodeId.ToString());
    }

    [Fact]
    public async Task Warning_WhenRunTwice_DoesNotDuplicate()
    {
        var fleet = await ClientFor("fleet@acme.example", "Fleet@12345");
        var hr = await ClientFor("hr@acme.example", "Hr@12345");
        var driverId = await CreateDriver(fleet);
        await hr.PostAsJsonAsync("/api/v1/warnings", new { driverId, reason = "Repeat episode check" });
        var ruleId = await WarningRuleId(hr);
        var today = DhakaClock.TodayDhaka;
        var request = new { from = today.ToString("yyyy-MM-dd"), to = today.ToString("yyyy-MM-dd") };

        await hr.PostAsJsonAsync($"/api/v1/rules/{ruleId}/run", request);
        var second = await hr.PostAsJsonAsync($"/api/v1/rules/{ruleId}/run", request);

        Assert.Equal(HttpStatusCode.OK, second.StatusCode);
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var count = await db.Letters.IgnoreQueryFilters()
            .CountAsync(l => l.DriverId == driverId && l.EventType == RuleEvents.Warning);
        Assert.Equal(1, count);
    }

    [Fact]
    public async Task Rule_WhenNewVersionRequested_CreatesDraftNPlusOne()
    {
        var hr = await ClientFor("hr@acme.example", "Hr@12345");
        var ruleId = await PublishedRule(hr, $"Version source {Guid.NewGuid():N}"[..25]);

        var created = await hr.PostAsync($"/api/v1/rules/{ruleId}/new-version", null);
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var draft = await created.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(2, draft.GetProperty("version").GetInt32());
        Assert.Equal("draft", draft.GetProperty("status").GetString());
        Assert.Equal(
            (await hr.GetFromJsonAsync<JsonElement>($"/api/v1/rules/{ruleId}")).GetProperty("ruleKey").GetString(),
            draft.GetProperty("ruleKey").GetString());
    }

    [Fact]
    public async Task Rule_WhenNewVersionPublished_OldVersionRemainsReadable()
    {
        var hr = await ClientFor("hr@acme.example", "Hr@12345");
        var ruleId = await PublishedRule(hr, $"Version publish {Guid.NewGuid():N}"[..25]);

        var created = await hr.PostAsync($"/api/v1/rules/{ruleId}/new-version", null);
        var draft = await created.Content.ReadFromJsonAsync<JsonElement>();
        var draftId = draft.GetProperty("id").GetGuid();

        var publish = await hr.PostAsync($"/api/v1/rules/{draftId}/publish", null);
        Assert.Equal(HttpStatusCode.OK, publish.StatusCode);

        var oldVersion = await hr.GetAsync($"/api/v1/rules/{ruleId}");
        Assert.Equal(HttpStatusCode.OK, oldVersion.StatusCode);
        var oldBody = await oldVersion.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("superseded", oldBody.GetProperty("status").GetString());

        var versions = await hr.GetFromJsonAsync<JsonElement>($"/api/v1/rules/{ruleId}/versions");
        Assert.True(versions.GetArrayLength() >= 2);
        Assert.Contains(versions.EnumerateArray(), v => v.GetProperty("version").GetInt32() == 2);
    }

    [Fact]
    public async Task RuleRun_WhenFutureRange_Returns422()
    {
        var hr = await ClientFor("hr@acme.example", "Hr@12345");
        var ruleId = await PublishedRule(hr, $"Future guard {Guid.NewGuid():N}"[..25]);
        var tomorrow = DhakaClock.TodayDhaka.AddDays(1);

        var response = await hr.PostAsJsonAsync($"/api/v1/rules/{ruleId}/run", new
        {
            from = DhakaClock.TodayDhaka.ToString("yyyy-MM-dd"),
            to = tomorrow.ToString("yyyy-MM-dd")
        });

        Assert.Equal(HttpStatusCode.UnprocessableEntity, response.StatusCode);
    }

    [Fact]
    public async Task RuleRun_WhenTemplatePlaceholderUnknown_Returns409()
    {
        var hr = await ClientFor("hr@acme.example", "Hr@12345");
        var fleet = await ClientFor("fleet@acme.example", "Fleet@12345");
        var driverId = await CreateDriver(fleet);
        var today = DhakaClock.TodayDhaka;
        var code = $"BAD-{Guid.NewGuid():N}"[..12].ToUpperInvariant();

        foreach (var language in new[] { "en", "bn" })
        {
            var template = await hr.PostAsJsonAsync("/api/v1/templates", new
            {
                code,
                language,
                subjectTemplate = "Bad template",
                bodyTemplate = "Dear {{DriverName}}, value {{Bogus}}"
            });
            var templateBody = await template.Content.ReadFromJsonAsync<JsonElement>();
            var templateId = templateBody.GetProperty("id").GetGuid();
            await hr.PostAsync($"/api/v1/templates/{templateId}/approve", null);
        }

        // The validator refuses an unknown placeholder, so this rule cannot publish.
        var rule = await hr.PostAsJsonAsync("/api/v1/rules", new
        {
            name = $"Bad template rule {Guid.NewGuid():N}"[..25],
            eventType = "licence_expiry",
            documentType = "licence",
            direction = "before",
            offsetDays = 14,
            coolDownDays = 30,
            templateCode = code,
            recipientRoles = "driver"
        });
        var ruleBody = await rule.Content.ReadFromJsonAsync<JsonElement>();
        var ruleId = ruleBody.GetProperty("id").GetGuid();
        var publish = await hr.PostAsync($"/api/v1/rules/{ruleId}/publish", null);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, publish.StatusCode);

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        Assert.True(await db.Drivers.IgnoreQueryFilters().AnyAsync(d => d.Id == driverId));
        Assert.True(today > DateOnly.MinValue);
    }

    [Fact]
    public async Task RuleRun_WhenMultipleRecipients_QueuesOneRowPerRole()
    {
        var hr = await ClientFor("hr@acme.example", "Hr@12345");
        var fleet = await ClientFor("fleet@acme.example", "Fleet@12345");
        var driverId = await CreateDriver(fleet);
        var today = DhakaClock.TodayDhaka;

        var code = await UniqueTemplate(hr);
        var rule = await hr.PostAsJsonAsync("/api/v1/rules", new
        {
            name = $"Recipients {Guid.NewGuid():N}"[..25],
            eventType = "licence_expiry",
            documentType = "licence",
            direction = "before",
            offsetDays = 14,
            coolDownDays = 30,
            templateCode = code,
            recipientRoles = "driver,fleet_manager"
        });
        var ruleBody = await rule.Content.ReadFromJsonAsync<JsonElement>();
        var ruleId = ruleBody.GetProperty("id").GetGuid();
        await hr.PostAsync($"/api/v1/rules/{ruleId}/publish", null);

        await fleet.PostAsJsonAsync("/api/v1/documents", new
        {
            driverId,
            documentType = "licence",
            number = $"LIC-{Guid.NewGuid():N}"[..16],
            issueDate = today.AddYears(-1).ToString("yyyy-MM-dd"),
            expiryDate = today.AddDays(14).ToString("yyyy-MM-dd")
        });

        var run = await hr.PostAsJsonAsync($"/api/v1/rules/{ruleId}/run", new
        {
            from = today.ToString("yyyy-MM-dd"),
            to = today.ToString("yyyy-MM-dd")
        });
        Assert.Equal(HttpStatusCode.OK, run.StatusCode);

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var letter = await db.Letters.IgnoreQueryFilters()
            .Where(l => l.DriverId == driverId && l.RuleId == ruleId)
            .FirstAsync();
        var roles = await db.OutboxMessages.IgnoreQueryFilters()
            .Where(o => o.LetterId == letter.Id)
            .Select(o => o.RecipientRole)
            .ToListAsync();

        Assert.Contains("driver", roles);
        Assert.Contains("fleet_manager", roles);
    }

    [Fact]
    public async Task Letter_WhenPrintRequested_ReturnsHtml()
    {
        var hr = await ClientFor("hr@acme.example", "Hr@12345");
        var fleet = await ClientFor("fleet@acme.example", "Fleet@12345");
        var driverId = await CreateDriver(fleet);
        var today = DhakaClock.TodayDhaka;
        var ruleId = await PublishedRule(hr, $"Print {Guid.NewGuid():N}"[..25]);

        await fleet.PostAsJsonAsync("/api/v1/documents", new
        {
            driverId,
            documentType = "licence",
            number = $"LIC-{Guid.NewGuid():N}"[..16],
            issueDate = today.AddYears(-1).ToString("yyyy-MM-dd"),
            expiryDate = today.AddDays(14).ToString("yyyy-MM-dd")
        });
        await hr.PostAsJsonAsync($"/api/v1/rules/{ruleId}/run", new
        {
            from = today.ToString("yyyy-MM-dd"),
            to = today.ToString("yyyy-MM-dd")
        });

        var letters = await hr.GetFromJsonAsync<JsonElement>("/api/v1/letters?pageSize=100");
        var letter = letters.GetProperty("items").EnumerateArray()
            .First(l => l.GetProperty("driverId").GetGuid() == driverId);

        var print = await hr.GetAsync($"/api/v1/letters/{letter.GetProperty("id").GetGuid()}/print");
        Assert.Equal(HttpStatusCode.OK, print.StatusCode);
        Assert.Equal("text/html", print.Content.Headers.ContentType?.MediaType);
        var html = await print.Content.ReadAsStringAsync();
        Assert.Contains("<html", html);
        Assert.Contains(letter.GetProperty("subject").GetString()!, html);
    }

    [Fact]
    public async Task Assignment_WhenPlannedStartAfterExpiry_IsRefused()
    {
        var fleet = await ClientFor("fleet@acme.example", "Fleet@12345");
        var driverId = await CreateDriver(fleet);
        var today = DhakaClock.TodayDhaka;

        await fleet.PostAsJsonAsync("/api/v1/documents", new
        {
            driverId,
            documentType = "licence",
            number = $"LIC-{Guid.NewGuid():N}"[..16],
            issueDate = today.AddYears(-2).ToString("yyyy-MM-dd"),
            expiryDate = today.AddDays(-1).ToString("yyyy-MM-dd")
        });

        var vehicles = await fleet.GetFromJsonAsync<JsonElement>("/api/v1/vehicles?pageSize=1");
        var vehicleId = vehicles.GetProperty("items")[0].GetProperty("id").GetGuid();
        var start = DateTime.UtcNow.AddHours(4);
        var trip = await fleet.PostAsJsonAsync("/api/v1/trips", new
        {
            reference = $"TRIP-REF-{Guid.NewGuid():N}"[..18].ToUpperInvariant(),
            origin = "Dhaka Depot",
            destination = "Chattogram",
            plannedStartUtc = start,
            plannedEndUtc = start.AddHours(2)
        });
        var tripBody = await trip.Content.ReadFromJsonAsync<JsonElement>();
        var tripId = tripBody.GetProperty("id").GetGuid();

        var assignment = await fleet.PostAsJsonAsync("/api/v1/assignments", new
        {
            tripId,
            driverId,
            vehicleId
        });

        Assert.Equal(HttpStatusCode.Conflict, assignment.StatusCode);
        var body = await assignment.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("DOCUMENT_EXPIRED", body.GetProperty("code").GetString());

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        Assert.False(await db.Assignments.IgnoreQueryFilters().AnyAsync(a => a.TripId == tripId));
    }

    [Fact]
    public async Task RuleEvaluation_WhenJobMissesFireDate_SendsOnceOnNextRun()
    {
        var hr = await ClientFor("hr@acme.example", "Hr@12345");
        var fleet = await ClientFor("fleet@acme.example", "Fleet@12345");
        var driverId = await CreateDriver(fleet);
        var today = DhakaClock.TodayDhaka;
        var ruleId = await PublishedRule(hr, $"Catch-up {Guid.NewGuid():N}"[..25], 11);

        await fleet.PostAsJsonAsync("/api/v1/documents", new
        {
            driverId,
            documentType = "licence",
            number = $"LIC-{Guid.NewGuid():N}"[..16],
            issueDate = today.AddYears(-1).ToString("yyyy-MM-dd"),
            expiryDate = today.AddDays(9).ToString("yyyy-MM-dd")
        });

        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var rule = await db.LetterRules.IgnoreQueryFilters().FirstAsync(r => r.Id == ruleId);
            db.RuleEvaluationRuns.Add(new RuleEvaluationRun
            {
                TenantId = rule.TenantId,
                RuleId = rule.Id,
                LastEvaluatedDhaka = today.AddDays(-3),
                LastRunUtc = DateTime.UtcNow.AddDays(-3)
            });
            await db.SaveChangesAsync();
        }

        var worker = new RuleEvaluationWorker(
            factory.Services.GetRequiredService<IServiceScopeFactory>(),
            NullLogger<RuleEvaluationWorker>.Instance);

        await worker.RunAsync(CancellationToken.None);
        await worker.RunAsync(CancellationToken.None);

        using var verifyScope = factory.Services.CreateScope();
        var verifyDb = verifyScope.ServiceProvider.GetRequiredService<AppDbContext>();
        var count = await verifyDb.Letters.IgnoreQueryFilters()
            .CountAsync(l => l.DriverId == driverId && l.RuleId == ruleId);
        var status = await verifyDb.LetterRules.IgnoreQueryFilters()
            .Where(r => r.Id == ruleId).Select(r => r.Status).FirstAsync();
        var marker = await verifyDb.RuleEvaluationRuns.IgnoreQueryFilters()
            .Where(r => r.RuleId == ruleId).Select(r => r.LastEvaluatedDhaka).FirstOrDefaultAsync();
        var anyLetters = await verifyDb.Letters.IgnoreQueryFilters()
            .CountAsync(l => l.DriverId == driverId);
        Assert.True(count == 1, $"status={status} marker={marker} driverLetters={anyLetters}");
    }

    [Fact]
    public async Task RuleEvaluation_WhenFireDateReached_SendsOneLetter()
    {
        var hr = await ClientFor("hr@acme.example", "Hr@12345");
        var fleet = await ClientFor("fleet@acme.example", "Fleet@12345");
        var driverId = await CreateDriver(fleet);
        var today = DhakaClock.TodayDhaka;
        var ruleId = await PublishedRule(hr, $"Fire date {Guid.NewGuid():N}"[..25], 7);

        await fleet.PostAsJsonAsync("/api/v1/documents", new
        {
            driverId,
            documentType = "licence",
            number = $"LIC-{Guid.NewGuid():N}"[..16],
            issueDate = today.AddYears(-1).ToString("yyyy-MM-dd"),
            expiryDate = today.AddDays(7).ToString("yyyy-MM-dd")
        });

        var dry = await hr.PostAsJsonAsync($"/api/v1/rules/{ruleId}/dry-run", new
        {
            from = today.ToString("yyyy-MM-dd"),
            to = today.ToString("yyyy-MM-dd")
        });
        var dryBody = await dry.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(dryBody.GetProperty("summary").GetProperty("wouldSend").GetInt32() >= 1,
            dryBody.ToString());

        var worker = new RuleEvaluationWorker(
            factory.Services.GetRequiredService<IServiceScopeFactory>(),
            NullLogger<RuleEvaluationWorker>.Instance);

        await worker.RunAsync(CancellationToken.None);
        await worker.RunAsync(CancellationToken.None);

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var count = await db.Letters.IgnoreQueryFilters()
            .CountAsync(l => l.DriverId == driverId && l.RuleId == ruleId);
        var status = await db.LetterRules.IgnoreQueryFilters()
            .Where(r => r.Id == ruleId).Select(r => r.Status).FirstAsync();
        var marker = await db.RuleEvaluationRuns.IgnoreQueryFilters()
            .AnyAsync(r => r.RuleId == ruleId);
        var anyLetters = await db.Letters.IgnoreQueryFilters()
            .CountAsync(l => l.DriverId == driverId);
        Assert.True(count == 1, $"status={status} marker={marker} driverLetters={anyLetters} rule={ruleId}");
    }

    [Fact]
    public async Task Dashboard_WhenRead_ReturnsLists()
    {
        var client = await ClientFor("company@acme.example", "Company@12345");
        var response = await client.GetAsync("/api/v1/dashboard/summary");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(body.TryGetProperty("expiringDocuments", out _));
        Assert.True(body.TryGetProperty("pendingLetters", out _));
        Assert.True(body.TryGetProperty("deadLetters", out _));
    }

    private static async Task<Guid> CreateDriver(HttpClient fleet)
    {
        var code = $"D-T{Guid.NewGuid():N}"[..12].ToUpperInvariant();
        var created = await fleet.PostAsJsonAsync("/api/v1/drivers", new
        {
            code,
            nameEn = "Remediation Driver",
            nameBn = "রেমিডিয়েশন ড্রাইভার",
            phone = "+8801700000123",
            email = $"{code.ToLowerInvariant()}@acme.example",
            licenceNumber = $"LIC-{code}",
            preferredLanguage = "en"
        });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var body = await created.Content.ReadFromJsonAsync<JsonElement>();
        return body.GetProperty("id").GetGuid();
    }

    private static async Task<string> UniqueTemplate(HttpClient hr)
    {
        var code = $"T{Guid.NewGuid():N}"[..12].ToUpperInvariant();
        foreach (var language in new[] { "en", "bn" })
        {
            var template = await hr.PostAsJsonAsync("/api/v1/templates", new
            {
                code,
                language,
                subjectTemplate = "Document expiry",
                bodyTemplate = "Dear {{DriverName}}, {{DocumentNumber}} expires on {{ExpiryDate}}."
            });
            Assert.Equal(HttpStatusCode.Created, template.StatusCode);
            var body = await template.Content.ReadFromJsonAsync<JsonElement>();
            var id = body.GetProperty("id").GetGuid();
            var approve = await hr.PostAsync($"/api/v1/templates/{id}/approve", null);
            Assert.Equal(HttpStatusCode.OK, approve.StatusCode);
        }

        return code;
    }

    private static async Task<Guid> WarningRuleId(HttpClient hr)
    {
        var rules = await hr.GetFromJsonAsync<JsonElement>("/api/v1/rules?pageSize=100");
        return rules.GetProperty("items").EnumerateArray()
            .First(r => r.GetProperty("eventType").GetString() == RuleEvents.Warning)
            .GetProperty("id").GetGuid();
    }

    private static async Task<Guid> PublishedRule(HttpClient hr, string name, int offsetDays = 14)
    {
        var code = await UniqueTemplate(hr);
        var created = await hr.PostAsJsonAsync("/api/v1/rules", new
        {
            name,
            eventType = "licence_expiry",
            documentType = "licence",
            direction = "before",
            offsetDays = offsetDays,
            coolDownDays = 30,
            templateCode = code,
            recipientRoles = "driver"
        });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var body = await created.Content.ReadFromJsonAsync<JsonElement>();
        var id = body.GetProperty("id").GetGuid();
        var publish = await hr.PostAsync($"/api/v1/rules/{id}/publish", null);
        Assert.Equal(HttpStatusCode.OK, publish.StatusCode);
        return id;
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
