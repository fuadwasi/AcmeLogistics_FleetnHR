using System.Net;
using System.Net.Mail;
using Acme.Api.Domain;
using Acme.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace Acme.Api.Infrastructure;

public interface IEmailSender
{
    Task SendAsync(OutboxMessage message, CancellationToken cancellationToken);
}

public sealed class SmtpEmailSender(IConfiguration configuration) : IEmailSender
{
    private readonly IConfiguration _configuration = configuration;

    public async Task SendAsync(OutboxMessage message, CancellationToken cancellationToken)
    {
        var host = _configuration["SMTP:Host"] ?? "localhost";
        var port = int.TryParse(_configuration["SMTP:Port"], out var parsed) ? parsed : 1025;
        var from = _configuration["SMTP:From"] ?? "no-reply@acme-logistics.local";

        using var client = new SmtpClient(host, port) { EnableSsl = false };
        using var mail = new MailMessage(from, message.RecipientEmail, message.Subject, message.Body);
        await client.SendMailAsync(mail, cancellationToken);
    }
}

public sealed class OutboxDispatcher(
    AppDbContext db,
    IEmailSender sender,
    int maxAttempts = 5)
{
    private readonly AppDbContext _db = db;
    private readonly IEmailSender _sender = sender;
    private readonly int _maxAttempts = Math.Max(1, maxAttempts);

    public async Task<int> DispatchAsync(
        DateTime nowUtc,
        int batchSize = 20,
        CancellationToken cancellationToken = default)
    {
        var letters = await _db.Letters.IgnoreQueryFilters().ToDictionaryAsync(l => l.Id, cancellationToken);

        var due = await _db.OutboxMessages
            .IgnoreQueryFilters()
            .Where(m => (m.Status == "pending" || m.Status == "failed") &&
                        (m.NextAttemptUtc == null || m.NextAttemptUtc <= nowUtc))
            .OrderBy(m => m.NextAttemptUtc)
            .Take(Math.Clamp(batchSize, 1, 200))
            .ToListAsync(cancellationToken);

        foreach (var message in due)
        {
            try
            {
                await _sender.SendAsync(message, cancellationToken);
                message.Status = "sent";
                message.SentAtUtc = nowUtc;
                message.LastError = null;
                message.NextAttemptUtc = null;
                if (letters.TryGetValue(message.LetterId, out var sentLetter))
                {
                    sentLetter.Status = LetterStatuses.Sent;
                }
            }
            catch (Exception exception)
            {
                message.Attempts++;
                message.LastError = exception.Message;
                if (message.Attempts >= _maxAttempts)
                {
                    message.Status = "dead_letter";
                    message.NextAttemptUtc = null;
                    if (letters.TryGetValue(message.LetterId, out var deadLetter))
                    {
                        deadLetter.Status = LetterStatuses.DeadLetter;
                    }
                }
                else
                {
                    message.Status = "failed";
                    message.NextAttemptUtc = nowUtc + DelayForAttempt(message.Attempts);
                    if (letters.TryGetValue(message.LetterId, out var failedLetter))
                    {
                        failedLetter.Status = LetterStatuses.Failed;
                    }
                }
            }
        }

        await _db.SaveChangesAsync(cancellationToken);
        return due.Count;
    }

    public static TimeSpan DelayForAttempt(int attempt) => attempt switch
    {
        1 => TimeSpan.FromMinutes(1),
        2 => TimeSpan.FromMinutes(5),
        3 => TimeSpan.FromMinutes(15),
        4 => TimeSpan.FromMinutes(60),
        _ => TimeSpan.FromHours(6)
    };
}

public sealed class OutboxBackgroundService(
    IServiceScopeFactory scopeFactory,
    IConfiguration configuration,
    ILogger<OutboxBackgroundService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var bypass = TenantBypass.Enable();
                using var scope = scopeFactory.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                var sender = scope.ServiceProvider.GetRequiredService<IEmailSender>();
                var maxAttempts = configuration.GetValue<int?>("OUTBOX:MAX_ATTEMPTS") ?? 5;
                var dispatcher = new OutboxDispatcher(db, sender, maxAttempts);
                var count = await dispatcher.DispatchAsync(DateTime.UtcNow, 20, stoppingToken);
                if (count > 0)
                {
                    logger.LogInformation("Dispatched {Count} outbox messages.", count);
                }
            }
            catch (Exception exception)
            {
                logger.LogError(exception, "Outbox dispatch failed.");
            }

            await Task.Delay(TimeSpan.FromSeconds(30), stoppingToken);
        }
    }
}
