using Acme.Api.Application;
using Acme.Api.Domain;
using Acme.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace Acme.Api.Infrastructure;

public sealed class RuleEvaluationWorker(
    IServiceScopeFactory scopeFactory,
    ILogger<RuleEvaluationWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await RunAsync(stoppingToken);
            }
            catch (Exception exception)
            {
                logger.LogError(exception, "Rule evaluation failed.");
            }

            await Task.Delay(TimeSpan.FromMinutes(15), stoppingToken);
        }
    }

    public async Task<int> RunAsync(CancellationToken ct)
    {
        using var bypass = TenantBypass.Enable();
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var today = DhakaClock.TodayDhaka;
        var rules = await db.LetterRules.IgnoreQueryFilters()
            .Where(r => r.Status == RuleStatuses.Published)
            .ToListAsync(ct);

        var issued = 0;
        foreach (var rule in rules)
        {
            try
            {
                issued += await EvaluateRuleAsync(db, rule, today, ct);
            }
            catch (Exception exception)
            {
                logger.LogError(exception, "Rule {RuleId} could not be evaluated.", rule.Id);
            }
        }

        return issued;
    }

    private static async Task<int> EvaluateRuleAsync(
        AppDbContext db, LetterRule rule, DateOnly today, CancellationToken ct)
    {
        var issued = 0;
        {
            var run = await db.RuleEvaluationRuns.IgnoreQueryFilters()
                .FirstOrDefaultAsync(r => r.TenantId == rule.TenantId && r.RuleId == rule.Id, ct);

            var from = run?.LastEvaluatedDhaka ?? today;
            if (from > today)
            {
                from = today;
            }

            if (rule.EventType == RuleEvents.Warning)
            {
                var warnings = await RuleCandidates.WarningsAsync(db, rule.TenantId, rule, from, today, ct);
                if (warnings.Count > 0)
                {
                    issued += await LetterIssuance.IssueWarningsAsync(
                        db, rule.TenantId, null, rule, warnings, DateTime.UtcNow, ct);
                }
            }
            else
            {
                var candidates = await RuleCandidates.ExpiryAsync(
                    db, rule.TenantId, rule, from, today, null, null, ct);
                if (candidates.Count > 0)
                {
                    var result = await LetterIssuance.IssueExpiryAsync(
                        db, rule.TenantId, null, rule, candidates, DateTime.UtcNow, ct);
                    issued += result.issued;
                }
            }

            if (run is null)
            {
                db.RuleEvaluationRuns.Add(new RuleEvaluationRun
                {
                    TenantId = rule.TenantId,
                    RuleId = rule.Id,
                    LastEvaluatedDhaka = today,
                    LastRunUtc = DateTime.UtcNow
                });
            }
            else
            {
                run.LastEvaluatedDhaka = today;
                run.LastRunUtc = DateTime.UtcNow;
            }

            await db.SaveChangesAsync(ct);
        }

        return issued;
    }
}
