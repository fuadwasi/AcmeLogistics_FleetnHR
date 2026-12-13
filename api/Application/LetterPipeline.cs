using Acme.Api.Domain;
using Acme.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace Acme.Api.Application;

public sealed record WarningCandidate(
    Guid DriverId,
    string DriverName,
    string DriverNameBn,
    string Language,
    Guid EpisodeId,
    string Reason,
    DateOnly IncidentDate);

public static class RuleCandidates
{
    public static async Task<List<LetterCandidate>> ExpiryAsync(
        AppDbContext db,
        Guid tenantId,
        LetterRule rule,
        DateOnly from,
        DateOnly to,
        Guid? driverId,
        Guid? vehicleId,
        CancellationToken ct)
    {
        var drivers = await db.Drivers.IgnoreQueryFilters()
            .Where(d => d.TenantId == tenantId && d.IsActive)
            .ToListAsync(ct);
        var documents = await db.Documents.IgnoreQueryFilters()
            .Where(d => d.TenantId == tenantId && d.IsActive && d.DocumentType == rule.DocumentType)
            .Where(d => vehicleId == null || d.VehicleId == vehicleId)
            .ToListAsync(ct);
        var letters = await db.Letters.IgnoreQueryFilters()
            .Where(l => l.TenantId == tenantId)
            .ToListAsync(ct);
        var suppressions = await db.LetterSuppressions.IgnoreQueryFilters()
            .Where(s => s.TenantId == tenantId)
            .ToListAsync(ct);
        var vehicles = await db.Vehicles.IgnoreQueryFilters()
            .Where(v => v.TenantId == tenantId)
            .ToListAsync(ct);
        var assignments = await db.Assignments.IgnoreQueryFilters()
            .Where(a => a.TenantId == tenantId && a.Status == "active")
            .ToListAsync(ct);
        var company = await db.Tenants.AsNoTracking()
            .Where(t => t.Id == tenantId)
            .Select(t => t.Name)
            .FirstAsync(ct);

        var candidates = new List<LetterCandidate>();
        foreach (var document in documents)
        {
            Driver? driver = null;
            if (document.DriverId is not null)
            {
                driver = drivers.FirstOrDefault(d => d.Id == document.DriverId);
            }
            else if (document.VehicleId is not null)
            {
                var assignment = assignments.FirstOrDefault(a => a.VehicleId == document.VehicleId);
                driver = assignment is null ? null : drivers.FirstOrDefault(d => d.Id == assignment.DriverId);
            }

            if (driver is null) continue;
            if (driverId is not null && driver.Id != driverId) continue;

            var vehicle = vehicles.FirstOrDefault(v => v.Id == document.VehicleId);
            var candidate = LetterEvaluator.Evaluate(
                rule, driver, document, letters, suppressions,
                vehicle?.Registration ?? string.Empty, company, to);
            if (candidate.FireDate < from || candidate.FireDate > to) continue;
            candidates.Add(candidate with
            {
                VehicleId = document.VehicleId,
                VehicleRegistration = vehicle?.Registration ?? string.Empty
            });
        }

        return candidates;
    }

    public static async Task<List<WarningCandidate>> WarningsAsync(
        AppDbContext db,
        Guid tenantId,
        LetterRule rule,
        DateOnly from,
        DateOnly to,
        CancellationToken ct)
    {
        var episodes = await db.WarningEpisodes.IgnoreQueryFilters()
            .Where(e => e.TenantId == tenantId)
            .ToListAsync(ct);
        var drivers = await db.Drivers.IgnoreQueryFilters()
            .Where(d => d.TenantId == tenantId)
            .ToListAsync(ct);
        var letters = await db.Letters.IgnoreQueryFilters()
            .Where(l => l.TenantId == tenantId && l.EventType == RuleEvents.Warning)
            .Select(l => new { l.DriverId, l.SubjectReference })
            .ToListAsync(ct);

        var candidates = new List<WarningCandidate>();
        foreach (var episode in episodes)
        {
            var incident = DhakaClock.DhakaDate(episode.CreatedAtUtc);
            if (incident < from || incident > to) continue;
            var driver = drivers.FirstOrDefault(d => d.Id == episode.DriverId);
            if (driver is null) continue;
            var reference = episode.Id.ToString();
            if (letters.Any(l => l.DriverId == driver.Id && l.SubjectReference == reference)) continue;
            candidates.Add(new WarningCandidate(
                driver.Id,
                driver.NameEn,
                driver.NameBn,
                driver.PreferredLanguage,
                episode.Id,
                episode.Reason,
                incident));
        }

        return candidates;
    }
}

public static class LetterIssuance
{
    public static async Task<(int issued, int suppressed)> IssueExpiryAsync(
        AppDbContext db,
        Guid tenantId,
        Guid? actorId,
        LetterRule rule,
        IReadOnlyList<LetterCandidate> candidates,
        DateTime nowUtc,
        CancellationToken ct)
    {
        var company = await db.Tenants.AsNoTracking()
            .Where(t => t.Id == tenantId)
            .Select(t => t.Name)
            .FirstAsync(ct);
        var templates = await ApprovedTemplates(db, tenantId, rule.TemplateCode, ct);
        var drivers = await db.Drivers.IgnoreQueryFilters()
            .Where(d => d.TenantId == tenantId)
            .ToDictionaryAsync(d => d.Id, ct);
        var roleEmails = await RecipientRoles(db, tenantId, ct);
        var configured = ConfiguredRoles(rule);

        var issued = 0;
        var suppressed = 0;
        foreach (var candidate in candidates)
        {
            if (candidate.Suppressed)
            {
                db.LetterSuppressions.Add(new LetterSuppression
                {
                    TenantId = tenantId,
                    DriverId = candidate.DriverId,
                    RuleId = rule.Id,
                    RuleKey = rule.RuleKey,
                    EventType = rule.EventType,
                    SubjectReference = candidate.SubjectReference,
                    Reason = candidate.Reason,
                    LiftDate = candidate.LiftDate ?? DhakaClock.TodayDhaka.AddDays(rule.CoolDownDays),
                    EvaluatedAtUtc = nowUtc
                });
                suppressed++;
                continue;
            }

            if (!candidate.WouldSend) continue;
            if (!templates.TryGetValue(candidate.Language, out var template)) continue;
            if (!drivers.TryGetValue(candidate.DriverId, out var driver)) continue;

            var rendered = TemplateRenderer.Render(
                template.SubjectTemplate,
                template.BodyTemplate,
                new Dictionary<string, string>
                {
                    ["DriverName"] = driver.NameEn,
                    ["DriverNameBn"] = driver.NameBn,
                    ["DocumentType"] = candidate.DocumentType,
                    ["DocumentNumber"] = candidate.DocumentNumber,
                    ["ExpiryDate"] = candidate.ExpiryDate.ToString("yyyy-MM-dd"),
                    ["VehicleRegistration"] = candidate.VehicleRegistration,
                    ["CompanyName"] = company
                },
                rule.EventType);

            var letter = new Letter
            {
                TenantId = tenantId,
                DriverId = candidate.DriverId,
                RuleId = rule.Id,
                RuleKey = rule.RuleKey,
                EventType = rule.EventType,
                SubjectReference = candidate.SubjectReference,
                Language = candidate.Language,
                Subject = rendered.Subject,
                Body = rendered.Body,
                Status = LetterStatuses.Queued,
                CreatedByUserId = actorId
            };
            db.Letters.Add(letter);
            AddOutbox(db, tenantId, letter, driver, roleEmails, configured);
            issued++;
        }

        await db.SaveChangesAsync(ct);
        return (issued, suppressed);
    }

    public static async Task<int> IssueWarningsAsync(
        AppDbContext db,
        Guid tenantId,
        Guid? actorId,
        LetterRule rule,
        IReadOnlyList<WarningCandidate> candidates,
        DateTime nowUtc,
        CancellationToken ct)
    {
        var company = await db.Tenants.AsNoTracking()
            .Where(t => t.Id == tenantId)
            .Select(t => t.Name)
            .FirstAsync(ct);
        var templates = await ApprovedTemplates(db, tenantId, rule.TemplateCode, ct);
        var drivers = await db.Drivers.IgnoreQueryFilters()
            .Where(d => d.TenantId == tenantId)
            .ToDictionaryAsync(d => d.Id, ct);
        var roleEmails = await RecipientRoles(db, tenantId, ct);
        var configured = ConfiguredRoles(rule);

        var issued = 0;
        foreach (var candidate in candidates)
        {
            if (!templates.TryGetValue(candidate.Language, out var template)) continue;
            if (!drivers.TryGetValue(candidate.DriverId, out var driver)) continue;

            var rendered = TemplateRenderer.Render(
                template.SubjectTemplate,
                template.BodyTemplate,
                new Dictionary<string, string>
                {
                    ["DriverName"] = driver.NameEn,
                    ["DriverNameBn"] = driver.NameBn,
                    ["WarningDescription"] = candidate.Reason,
                    ["IncidentDate"] = candidate.IncidentDate.ToString("yyyy-MM-dd"),
                    ["CompanyName"] = company
                },
                RuleEvents.Warning);

            var letter = new Letter
            {
                TenantId = tenantId,
                DriverId = candidate.DriverId,
                RuleId = rule.Id,
                RuleKey = rule.RuleKey,
                EventType = RuleEvents.Warning,
                SubjectReference = candidate.EpisodeId.ToString(),
                Language = candidate.Language,
                Subject = rendered.Subject,
                Body = rendered.Body,
                Status = LetterStatuses.Queued,
                CreatedByUserId = actorId
            };
            db.Letters.Add(letter);
            AddOutbox(db, tenantId, letter, driver, roleEmails, configured);
            issued++;
        }

        await db.SaveChangesAsync(ct);
        return issued;
    }

    private static async Task<Dictionary<string, LetterTemplate>> ApprovedTemplates(
        AppDbContext db, Guid tenantId, string code, CancellationToken ct)
    {
        var rows = await db.LetterTemplates.IgnoreQueryFilters()
            .Where(t => t.TenantId == tenantId && t.Code == code && t.IsApproved)
            .OrderByDescending(t => t.Version)
            .ToListAsync(ct);

        var result = new Dictionary<string, LetterTemplate>();
        foreach (var row in rows)
        {
            result.TryAdd(row.Language, row);
        }

        return result;
    }

    private static async Task<Dictionary<string, string>> RecipientRoles(
        AppDbContext db, Guid tenantId, CancellationToken ct)
    {
        var users = await db.Users.IgnoreQueryFilters()
            .Where(u => u.TenantId == tenantId && u.IsActive)
            .ToListAsync(ct);

        var result = new Dictionary<string, string>();
        foreach (var role in new[] { "fleet_manager", "hr_officer", "company_admin" })
        {
            var email = users.FirstOrDefault(u => u.Role == role)?.Email;
            if (email is not null) result[role] = email;
        }

        return result;
    }

    private static string[] ConfiguredRoles(LetterRule rule) =>
        rule.RecipientRoles
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Distinct(StringComparer.Ordinal)
            .ToArray();

    private static void AddOutbox(
        AppDbContext db,
        Guid tenantId,
        Letter letter,
        Driver driver,
        IReadOnlyDictionary<string, string> roleEmails,
        IReadOnlyCollection<string> configuredRoles)
    {
        foreach (var role in configuredRoles)
        {
            if (role == "driver")
            {
                AddRow(db, tenantId, letter, driver.Email, role);
            }
            else if (roleEmails.TryGetValue(role, out var email))
            {
                AddRow(db, tenantId, letter, email, role);
            }
        }
    }

    private static void AddRow(AppDbContext db, Guid tenantId, Letter letter, string email, string role)
    {
        db.OutboxMessages.Add(new OutboxMessage
        {
            TenantId = tenantId,
            LetterId = letter.Id,
            RecipientRole = role,
            RecipientEmail = email,
            Subject = letter.Subject,
            Body = letter.Body,
            Status = "pending",
            NextAttemptUtc = DateTime.UtcNow
        });
    }
}
