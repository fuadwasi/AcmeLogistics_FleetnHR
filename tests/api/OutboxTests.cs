using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Acme.Api.Domain;
using Acme.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Acme.ApiTests;

public sealed class OutboxTests
{
    [Fact]
    public async Task Outbox_WhenDeliveryFails_RetriesThenDeadLetters()
    {
        using var factory = new ApiFactory();
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var (letter, message) = await AddMessage(db);
        var sender = new FailingSender();
        var dispatcher = new OutboxDispatcher(db, sender, 5);
        var now = new DateTime(2026, 12, 13, 10, 0, 0, DateTimeKind.Utc);

        await dispatcher.DispatchAsync(now);
        await db.Entry(message).ReloadAsync();
        Assert.Equal(1, message.Attempts);
        Assert.Equal("failed", message.Status);
        Assert.Equal(now.AddMinutes(1), message.NextAttemptUtc);

        for (var attempt = 2; attempt <= 5; attempt++)
        {
            now = message.NextAttemptUtc!.Value;
            await dispatcher.DispatchAsync(now);
            await db.Entry(message).ReloadAsync();
        }

        Assert.Equal(5, message.Attempts);
        Assert.Equal("dead_letter", message.Status);
        Assert.Null(message.NextAttemptUtc);
        Assert.Contains("SMTP timeout", message.LastError);

        await db.Entry(letter).ReloadAsync();
        Assert.Equal("dead_letter", letter.Status);
    }

    [Fact]
    public async Task Outbox_WhenDeliverySucceeds_MarksSent()
    {
        using var factory = new ApiFactory();
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var (letter, message) = await AddMessage(db);
        var dispatcher = new OutboxDispatcher(db, new SucceedingSender(), 5);
        var now = new DateTime(2026, 12, 13, 10, 0, 0, DateTimeKind.Utc);

        await dispatcher.DispatchAsync(now);
        await db.Entry(message).ReloadAsync();

        Assert.Equal("sent", message.Status);
        Assert.Equal(now, message.SentAtUtc);
        Assert.Equal(0, message.Attempts);

        await db.Entry(letter).ReloadAsync();
        Assert.Equal("sent", letter.Status);
    }

    [Fact]
    public async Task Outbox_WhenDeadLettered_IsVisibleAndResendable()
    {
        using var factory = new ApiFactory();
        Guid letterId;
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var (letter, message) = await AddMessage(db);
            message.Status = "dead_letter";
            message.Attempts = 5;
            message.LastError = "SMTP timeout";
            await db.SaveChangesAsync();
            letterId = letter.Id;
        }

        var client = factory.CreateClient();
        var login = await client.PostAsJsonAsync("/api/v1/auth/login", new
        {
            tenantCode = "ACME",
            email = "hr@acme.example",
            password = "Hr@12345"
        });
        login.EnsureSuccessStatusCode();
        var token = (await login.Content.ReadFromJsonAsync<LoginResponse>())!.AccessToken;
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var resend = await client.PostAsJsonAsync($"/api/v1/letters/{letterId}/resend", new { reason = "SMTP fixed" });
        Assert.Equal(HttpStatusCode.Accepted, resend.StatusCode);

        using var verifyScope = factory.Services.CreateScope();
        var verifyDb = verifyScope.ServiceProvider.GetRequiredService<AppDbContext>();
        var outbox = await verifyDb.OutboxMessages.IgnoreQueryFilters()
            .FirstAsync(o => o.LetterId == letterId);
        Assert.Equal("pending", outbox.Status);
        Assert.Null(outbox.LastError);
    }

    private static async Task<(Letter letter, OutboxMessage message)> AddMessage(AppDbContext db)
    {
        var tenant = await db.Tenants.IgnoreQueryFilters().FirstAsync(t => t.Code == "ACME");
        var letter = new Letter
        {
            TenantId = tenant.Id,
            DriverId = Guid.NewGuid(),
            RuleId = Guid.NewGuid(),
            RuleKey = Guid.NewGuid(),
            EventType = RuleEvents.InsuranceExpiry,
            SubjectReference = $"insurance:POL-{Guid.NewGuid():N}:2026-01-01",
            Language = "bn",
            Subject = "বীমা সতর্কতা",
            Body = "প্রিয় ড্রাইভার",
            Status = LetterStatuses.Queued
        };
        var message = new OutboxMessage
        {
            TenantId = tenant.Id,
            LetterId = letter.Id,
            RecipientRole = "driver",
            RecipientEmail = "driver@acme.example",
            Subject = letter.Subject,
            Body = letter.Body,
            Status = "pending",
            NextAttemptUtc = new DateTime(2026, 12, 13, 10, 0, 0, DateTimeKind.Utc)
        };
        db.Letters.Add(letter);
        db.OutboxMessages.Add(message);
        await db.SaveChangesAsync();
        return (letter, message);
    }

    private sealed class FailingSender : IEmailSender
    {
        public Task SendAsync(OutboxMessage message, CancellationToken cancellationToken) =>
            throw new InvalidOperationException("SMTP timeout");
    }

    private sealed class SucceedingSender : IEmailSender
    {
        public Task SendAsync(OutboxMessage message, CancellationToken cancellationToken) =>
            Task.CompletedTask;
    }

    private sealed record LoginResponse(string AccessToken, string RefreshToken, int ExpiresIn);
}
