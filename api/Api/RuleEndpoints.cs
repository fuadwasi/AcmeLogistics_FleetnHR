using Acme.Api.Application;
using Acme.Api.Domain;
using Acme.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace Acme.Api.Api;

public static class RuleEndpoints
{
    public static void Map(WebApplication app)
    {
        var api = app.MapGroup("/api/v1");

        api.MapGet("/templates", ListTemplates).RequireAuthorization("HrOfficer");
        api.MapPost("/templates", CreateTemplate).RequireAuthorization("HrOfficer");
        api.MapPost("/templates/{id:guid}/approve", ApproveTemplate).RequireAuthorization("HrOfficer");

        api.MapGet("/rules", ListRules).RequireAuthorization("HrOfficer");
        api.MapPost("/rules", CreateRule).RequireAuthorization("HrOfficer");
        api.MapGet("/rules/{id:guid}", GetRule).RequireAuthorization("HrOfficer");
        api.MapPut("/rules/{id:guid}", UpdateRule).RequireAuthorization("HrOfficer");
        api.MapPost("/rules/{id:guid}/validate", ValidateRule).RequireAuthorization("HrOfficer");
        api.MapPost("/rules/{id:guid}/publish", PublishRule).RequireAuthorization("HrOfficer");
        api.MapPost("/rules/{id:guid}/disable", DisableRule).RequireAuthorization("HrOfficer");
        api.MapPost("/rules/{id:guid}/new-version", NewRuleVersion).RequireAuthorization("HrOfficer");
        api.MapGet("/rules/{id:guid}/versions", RuleVersions).RequireAuthorization("HrOfficer");
        api.MapPost("/rules/{id:guid}/dry-run", DryRun).RequireAuthorization("HrOfficer");
        api.MapPost("/rules/{id:guid}/run", RunRule).RequireAuthorization("HrOfficer");

        api.MapGet("/letters", ListLetters).RequireAuthorization("HrOfficer");
        api.MapGet("/letters/{id:guid}", GetLetter).RequireAuthorization("HrOfficer");
        api.MapPost("/letters/{id:guid}/resend", ResendLetter).RequireAuthorization("HrOfficer");
        api.MapGet("/letters/{id:guid}/print", PrintLetter).RequireAuthorization("HrOfficer");

        api.MapGet("/warnings", ListWarnings).RequireAuthorization("HrOfficer");
        api.MapPost("/warnings", CreateWarning).RequireAuthorization("HrOfficer");
        api.MapGet("/audit", ListAudit).RequireAuthorization("CompanyAdmin");
    }

    private static async Task<IResult> ListTemplates(
        AppDbContext db, int? page, int? pageSize, CancellationToken ct)
    {
        var (p, s) = ApiHelpers.Page(page, pageSize);
        var query = db.LetterTemplates.AsNoTracking();
        var total = await query.CountAsync(ct);
        var items = await query.OrderBy(t => t.Code).ThenBy(t => t.Language).ThenByDescending(t => t.Version)
            .Skip((p - 1) * s).Take(s)
            .Select(t => new { t.Id, t.Code, t.Language, t.Version, t.IsApproved, t.ApprovedAtUtc })
            .ToListAsync(ct);
        return ApiHelpers.Page(items, p, s, total);
    }

    private static async Task<IResult> CreateTemplate(
        TemplateRequest request, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var errors = new List<ValidationError>();
        if (string.IsNullOrWhiteSpace(request.Code)) errors.Add(new("code", "Code is required."));
        if (request.Language is not ("en" or "bn")) errors.Add(new("language", "Use en or bn."));
        if (string.IsNullOrWhiteSpace(request.SubjectTemplate)) errors.Add(new("subjectTemplate", "Subject is required."));
        if (string.IsNullOrWhiteSpace(request.BodyTemplate)) errors.Add(new("bodyTemplate", "Body is required."));
        if (errors.Count > 0) return ApiProblems.Validation(errors);

        var version = await db.LetterTemplates
            .Where(t => t.Code == request.Code && t.Language == request.Language)
            .MaxAsync(t => (int?)t.Version, ct) ?? 0;
        var template = new LetterTemplate
        {
            TenantId = tenant.TenantId,
            Code = request.Code.Trim(),
            Language = request.Language,
            Version = version + 1,
            SubjectTemplate = request.SubjectTemplate.Trim(),
            BodyTemplate = request.BodyTemplate.Trim(),
            IsApproved = false
        };
        db.LetterTemplates.Add(template);
        await db.SaveChangesAsync(ct);
        await ApiHelpers.AuditAsync(db, tenant, "LetterTemplate", template.Id, "create", null,
            new { template.Code, template.Language, template.Version }, ct);
        return Results.Created($"/api/v1/templates/{template.Id}", new
        {
            template.Id,
            template.Code,
            template.Language,
            template.Version,
            template.IsApproved
        });
    }

    private static async Task<IResult> ApproveTemplate(
        Guid id, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var template = await db.LetterTemplates.FirstOrDefaultAsync(t => t.Id == id, ct);
        if (template is null) return ApiProblems.NotFound();
        template.IsApproved = true;
        template.ApprovedAtUtc = DateTime.UtcNow;
        template.ApprovedByUserId = tenant.UserId;
        await db.SaveChangesAsync(ct);
        await ApiHelpers.AuditAsync(db, tenant, "LetterTemplate", template.Id, "approve", null,
            new { template.IsApproved }, ct);
        return Results.Ok(new { template.Id, template.Code, template.Language, template.Version, template.IsApproved });
    }

    private static async Task<IResult> ListRules(
        AppDbContext db, int? page, int? pageSize, CancellationToken ct)
    {
        var (p, s) = ApiHelpers.Page(page, pageSize);
        var query = db.LetterRules.AsNoTracking();
        var total = await query.CountAsync(ct);
        var items = await query.OrderByDescending(r => r.PublishedAtUtc).ThenBy(r => r.Name)
            .Skip((p - 1) * s).Take(s)
            .Select(r => new
            {
                r.Id,
                r.RuleKey,
                r.Version,
                r.Name,
                r.EventType,
                r.DocumentType,
                r.Direction,
                r.OffsetDays,
                r.CoolDownDays,
                r.TemplateCode,
                r.RecipientRoles,
                r.Status,
                r.PublishedAtUtc,
                r.DisabledAtUtc
            })
            .ToListAsync(ct);
        return ApiHelpers.Page(items, p, s, total);
    }

    private static async Task<IResult> CreateRule(
        RuleRequest request, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var errors = RuleErrors(request);
        if (errors.Count > 0) return ApiProblems.Validation(errors);

        var rule = new LetterRule
        {
            TenantId = tenant.TenantId,
            Name = request.Name,
            EventType = request.EventType,
            DocumentType = request.DocumentType,
            Direction = request.Direction,
            OffsetDays = request.OffsetDays,
            CoolDownDays = request.CoolDownDays,
            TemplateCode = request.TemplateCode,
            RecipientRoles = request.RecipientRoles,
            Status = RuleStatuses.Draft,
            CreatedByUserId = tenant.UserId
        };
        db.LetterRules.Add(rule);
        await db.SaveChangesAsync(ct);
        await ApiHelpers.AuditAsync(db, tenant, "LetterRule", rule.Id, "create", null,
            new { rule.Name, rule.EventType, rule.DocumentType, rule.TemplateCode }, ct);
        return Results.Created($"/api/v1/rules/{rule.Id}", RuleDto(rule));
    }

    private static async Task<IResult> GetRule(Guid id, AppDbContext db, CancellationToken ct)
    {
        var rule = await db.LetterRules.AsNoTracking().FirstOrDefaultAsync(r => r.Id == id, ct);
        return rule is null ? ApiProblems.NotFound() : Results.Ok(RuleDto(rule));
    }

    private static async Task<IResult> UpdateRule(
        Guid id, RuleRequest request, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var rule = await db.LetterRules.FirstOrDefaultAsync(r => r.Id == id, ct);
        if (rule is null) return ApiProblems.NotFound();
        if (rule.Status != RuleStatuses.Draft)
        {
            return ApiProblems.Conflict("RULE_IMMUTABLE", "A published rule cannot be edited. Publish a new version.");
        }

        var errors = RuleErrors(request);
        if (errors.Count > 0) return ApiProblems.Validation(errors);

        var before = RuleDto(rule);
        rule.Name = request.Name;
        rule.EventType = request.EventType;
        rule.DocumentType = request.DocumentType;
        rule.Direction = request.Direction;
        rule.OffsetDays = request.OffsetDays;
        rule.CoolDownDays = request.CoolDownDays;
        rule.TemplateCode = request.TemplateCode;
        rule.RecipientRoles = request.RecipientRoles;
        await db.SaveChangesAsync(ct);
        await ApiHelpers.AuditAsync(db, tenant, "LetterRule", rule.Id, "update", before, RuleDto(rule), ct);
        return Results.Ok(RuleDto(rule));
    }

    private static async Task<IResult> ValidateRule(Guid id, AppDbContext db, CancellationToken ct)
    {
        var rule = await db.LetterRules.AsNoTracking().FirstOrDefaultAsync(r => r.Id == id, ct);
        if (rule is null) return ApiProblems.NotFound();
        var templates = await db.LetterTemplates.AsNoTracking().ToListAsync(ct);
        var errors = RuleValidator.Validate(rule, templates);
        return Results.Ok(new { valid = errors.Count == 0, errors });
    }

    private static async Task<IResult> PublishRule(
        Guid id, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var rule = await db.LetterRules.FirstOrDefaultAsync(r => r.Id == id, ct);
        if (rule is null) return ApiProblems.NotFound();
        if (rule.Status != RuleStatuses.Draft)
        {
            return ApiProblems.Conflict("RULE_IMMUTABLE", "Only a draft can be published.");
        }

        var templates = await db.LetterTemplates.AsNoTracking().ToListAsync(ct);
        var errors = RuleValidator.Validate(rule, templates);
        if (errors.Count > 0) return ApiProblems.Validation(errors);

        var lineageIds = await db.LetterRules
            .Where(r => r.TenantId == rule.TenantId && r.RuleKey == rule.RuleKey)
            .Select(r => r.Id)
            .ToListAsync(ct);

        foreach (var language in new[] { "en", "bn" })
        {
            var conflict = await db.LetterRuleConflictKeys.AsNoTracking()
                .Where(k => k.IsActive && k.RuleId != rule.Id && !lineageIds.Contains(k.RuleId) &&
                            k.EventType == rule.EventType &&
                            k.DocumentType == rule.DocumentType &&
                            k.TemplateCode == rule.TemplateCode &&
                            k.Language == language)
                .FirstOrDefaultAsync(ct);
            if (conflict is not null)
            {
                var existing = await db.LetterRules.AsNoTracking()
                    .FirstOrDefaultAsync(r => r.Id == conflict.RuleId, ct);
                return ApiProblems.Conflict("RULE_CONFLICT", "A published rule already uses this conflict key.",
                    new { existingRule = existing?.Name, existingRuleId = conflict.RuleId, language });
            }
        }

        var superseded = await db.LetterRules
            .Where(r => r.TenantId == rule.TenantId && r.RuleKey == rule.RuleKey &&
                        r.Id != rule.Id && r.Status == RuleStatuses.Published)
            .ToListAsync(ct);
        foreach (var older in superseded)
        {
            older.Status = RuleStatuses.Superseded;
        }

        if (superseded.Count > 0)
        {
            var olderIds = superseded.Select(r => r.Id).ToList();
            var olderKeys = await db.LetterRuleConflictKeys
                .Where(k => olderIds.Contains(k.RuleId))
                .ToListAsync(ct);
            foreach (var olderKey in olderKeys) olderKey.IsActive = false;
        }

        foreach (var language in new[] { "en", "bn" })
        {
            db.LetterRuleConflictKeys.Add(new LetterRuleConflictKey
            {
                TenantId = tenant.TenantId,
                RuleId = rule.Id,
                EventType = rule.EventType,
                DocumentType = rule.DocumentType,
                TemplateCode = rule.TemplateCode,
                Language = language,
                IsActive = true
            });
        }

        rule.Status = RuleStatuses.Published;
        rule.PublishedAtUtc = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        await ApiHelpers.AuditAsync(db, tenant, "LetterRule", rule.Id, "publish", null,
            new { rule.Version, rule.Status }, ct);
        return Results.Ok(RuleDto(rule));
    }

    private static async Task<IResult> DisableRule(
        Guid id, HttpRequest request, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var rule = await db.LetterRules.FirstOrDefaultAsync(r => r.Id == id, ct);
        if (rule is null) return ApiProblems.NotFound();
        if (rule.Status != RuleStatuses.Published)
        {
            return ApiProblems.Conflict("INVALID_TRANSITION", "Only a published rule can be disabled.");
        }

        RuleDisableRequest? body = null;
        if (request.HasJsonContentType())
        {
            body = await request.ReadFromJsonAsync<RuleDisableRequest>(ct);
        }

        var reason = body?.Reason?.Trim();
        if (string.IsNullOrWhiteSpace(reason))
        {
            return ApiProblems.Validation([new("reason", "A disable reason is required.")]);
        }

        rule.Status = RuleStatuses.Disabled;
        rule.DisabledAtUtc = DateTime.UtcNow;
        rule.DisableReason = reason;
        var keys = await db.LetterRuleConflictKeys.Where(k => k.RuleId == rule.Id).ToListAsync(ct);
        foreach (var key in keys) key.IsActive = false;
        await db.SaveChangesAsync(ct);
        await ApiHelpers.AuditAsync(db, tenant, "LetterRule", rule.Id, "disable", null,
            new { rule.Status, rule.DisabledAtUtc, rule.DisableReason }, ct);
        return Results.Ok(RuleDto(rule));
    }

    private static async Task<IResult> DryRun(
        Guid id, DryRunRequest request, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var rule = await db.LetterRules.AsNoTracking().FirstOrDefaultAsync(r => r.Id == id, ct);
        if (rule is null) return ApiProblems.NotFound();
        if (rule.Status != RuleStatuses.Published)
        {
            return ApiProblems.Conflict("RULE_NOT_PUBLISHED", "Only a published rule can be dry-run.");
        }

        if (rule.EventType == RuleEvents.Warning)
        {
            var warnings = await RuleCandidates.WarningsAsync(
                db, tenant.TenantId, rule, request.From, request.To, ct);
            return Results.Ok(new
            {
                rule = rule.Name,
                from = request.From,
                to = request.To,
                candidates = warnings.Select(w => new
                {
                    w.DriverId,
                    w.DriverName,
                    w.DriverNameBn,
                    w.EpisodeId,
                    w.IncidentDate,
                    w.Language,
                    w.Reason,
                    wouldSend = true,
                    suppressed = false
                }),
                summary = new
                {
                    wouldSend = warnings.Count,
                    suppressed = 0,
                    skipped = 0
                }
            });
        }

        var candidates = await RuleCandidates.ExpiryAsync(
            db, tenant.TenantId, rule, request.From, request.To, request.DriverId, request.VehicleId, ct);
        return Results.Ok(new
        {
            rule = rule.Name,
            from = request.From,
            to = request.To,
            candidates = candidates.Select(c => new
            {
                c.DriverId,
                c.DriverName,
                c.DriverNameBn,
                c.DocumentType,
                c.DocumentNumber,
                c.SubjectReference,
                c.FireDate,
                c.Language,
                c.TemplateCode,
                c.WouldSend,
                c.Suppressed,
                c.Reason,
                c.LiftDate
            }),
            summary = new
            {
                wouldSend = candidates.Count(c => c.WouldSend),
                suppressed = candidates.Count(c => c.Suppressed),
                skipped = candidates.Count(c => !c.WouldSend && !c.Suppressed)
            }
        });
    }

    private static async Task<IResult> RunRule(
        Guid id, DryRunRequest request, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var today = DhakaClock.TodayDhaka;
        if (request.To > today)
        {
            return ApiProblems.Validation(
                [new("to", "A live run is limited to today. Use a dry run for a future range.")]);
        }

        var rule = await db.LetterRules.AsNoTracking().FirstOrDefaultAsync(r => r.Id == id, ct);
        if (rule is null) return ApiProblems.NotFound();
        if (rule.Status != RuleStatuses.Published)
        {
            return ApiProblems.Conflict("RULE_NOT_PUBLISHED", "Only a published rule can run.");
        }

        try
        {
            if (rule.EventType == RuleEvents.Warning)
            {
                var warnings = await RuleCandidates.WarningsAsync(
                    db, tenant.TenantId, rule, request.From, today, ct);
                var issuedWarnings = await LetterIssuance.IssueWarningsAsync(
                    db, tenant.TenantId, tenant.UserId, rule, warnings, DateTime.UtcNow, ct);
                await ApiHelpers.AuditAsync(db, tenant, "LetterRule", rule.Id, "run", null,
                    new { issued = issuedWarnings }, ct);
                return Results.Ok(new { issued = issuedWarnings, suppressed = 0, skipped = 0 });
            }

            var candidates = await RuleCandidates.ExpiryAsync(
                db, tenant.TenantId, rule, request.From, today, request.DriverId, request.VehicleId, ct);
            var (issued, suppressed) = await LetterIssuance.IssueExpiryAsync(
                db, tenant.TenantId, tenant.UserId, rule, candidates, DateTime.UtcNow, ct);
            await ApiHelpers.AuditAsync(db, tenant, "LetterRule", rule.Id, "run", null,
                new { issued, suppressed }, ct);
            return Results.Ok(new
            {
                issued,
                suppressed,
                skipped = candidates.Count - issued - suppressed
            });
        }
        catch (TemplateRenderException exception)
        {
            return ApiProblems.Problem(
                "TEMPLATE_RENDER_FAILED",
                StatusCodes.Status409Conflict,
                exception.Message);
        }
    }

    private static async Task<IResult> NewRuleVersion(
        Guid id, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var rule = await db.LetterRules.AsNoTracking().FirstOrDefaultAsync(r => r.Id == id, ct);
        if (rule is null) return ApiProblems.NotFound();

        var next = await db.LetterRules
            .Where(r => r.RuleKey == rule.RuleKey)
            .MaxAsync(r => (int?)r.Version, ct) ?? rule.Version;

        var draft = new LetterRule
        {
            TenantId = tenant.TenantId,
            RuleKey = rule.RuleKey,
            Version = next + 1,
            Name = rule.Name,
            EventType = rule.EventType,
            DocumentType = rule.DocumentType,
            Direction = rule.Direction,
            OffsetDays = rule.OffsetDays,
            CoolDownDays = rule.CoolDownDays,
            TemplateCode = rule.TemplateCode,
            LanguagePolicy = rule.LanguagePolicy,
            RecipientRoles = rule.RecipientRoles,
            Status = RuleStatuses.Draft,
            CreatedByUserId = tenant.UserId
        };

        db.LetterRules.Add(draft);
        await db.SaveChangesAsync(ct);
        await ApiHelpers.AuditAsync(db, tenant, "LetterRule", draft.Id, "new-version", null,
            new { draft.RuleKey, draft.Version }, ct);
        return Results.Created($"/api/v1/rules/{draft.Id}", RuleDto(draft));
    }

    private static async Task<IResult> RuleVersions(Guid id, AppDbContext db, CancellationToken ct)
    {
        var rule = await db.LetterRules.AsNoTracking().FirstOrDefaultAsync(r => r.Id == id, ct);
        if (rule is null) return ApiProblems.NotFound();

        var versions = await db.LetterRules.AsNoTracking()
            .Where(r => r.RuleKey == rule.RuleKey)
            .OrderByDescending(r => r.Version)
            .ToListAsync(ct);
        return Results.Ok(versions.Select(RuleDto));
    }

    private static async Task<IResult> ListWarnings(
        AppDbContext db, int? page, int? pageSize, CancellationToken ct)
    {
        var (p, s) = ApiHelpers.Page(page, pageSize);
        var query = db.WarningEpisodes.AsNoTracking();
        var total = await query.CountAsync(ct);
        var episodes = await query.OrderByDescending(w => w.CreatedAtUtc)
            .Skip((p - 1) * s).Take(s).ToListAsync(ct);
        var drivers = await db.Drivers.AsNoTracking()
            .Where(d => episodes.Select(e => e.DriverId).Contains(d.Id))
            .ToDictionaryAsync(d => d.Id, ct);

        var items = episodes.Select(e => new
        {
            e.Id,
            e.DriverId,
            driverName = drivers.GetValueOrDefault(e.DriverId)?.NameEn,
            driverCode = drivers.GetValueOrDefault(e.DriverId)?.Code,
            e.Reason,
            e.CreatedAtUtc
        });
        return ApiHelpers.Page(items.ToList(), p, s, total);
    }

    private static async Task<IResult> CreateWarning(
        WarningRequest request, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Reason))
        {
            return ApiProblems.Validation([new("reason", "A reason is required.")]);
        }

        var driver = await db.Drivers.FirstOrDefaultAsync(d => d.Id == request.DriverId, ct);
        if (driver is null) return ApiProblems.NotFound();

        var episode = new WarningEpisode
        {
            TenantId = tenant.TenantId,
            DriverId = driver.Id,
            Reason = request.Reason.Trim(),
            CreatedByUserId = tenant.UserId
        };
        db.WarningEpisodes.Add(episode);
        await db.SaveChangesAsync(ct);
        await ApiHelpers.AuditAsync(db, tenant, "WarningEpisode", episode.Id, "create", null,
            new { episode.DriverId, episode.Reason }, ct);
        return Results.Created($"/api/v1/warnings/{episode.Id}", new
        {
            episode.Id,
            episode.DriverId,
            episode.Reason,
            episode.CreatedAtUtc
        });
    }

    private static async Task<IResult> PrintLetter(Guid id, AppDbContext db, CancellationToken ct)
    {
        var letter = await db.Letters.AsNoTracking().FirstOrDefaultAsync(l => l.Id == id, ct);
        if (letter is null) return ApiProblems.NotFound();

        var subject = System.Net.WebUtility.HtmlEncode(letter.Subject);
        var body = System.Net.WebUtility.HtmlEncode(letter.Body);
        var html = """
            <!doctype html>
            <html>
            <head>
              <meta charset="utf-8" />
              <title>__SUBJECT__</title>
              <style>
                body { font-family: 'Segoe UI', sans-serif; margin: 40px; line-height: 1.6; }
                h1 { font-size: 20px; }
                pre { white-space: pre-wrap; font-family: inherit; }
                @media print { body { margin: 0; } }
              </style>
            </head>
            <body>
              <h1>__SUBJECT__</h1>
              <pre>__BODY__</pre>
            </body>
            </html>
            """
            .Replace("__SUBJECT__", subject)
            .Replace("__BODY__", body);
        return Results.Content(html, "text/html", System.Text.Encoding.UTF8);
    }

    private static async Task<IResult> ListLetters(
        AppDbContext db, int? page, int? pageSize, CancellationToken ct)
    {
        var (p, s) = ApiHelpers.Page(page, pageSize);
        var query = db.Letters.AsNoTracking();
        var total = await query.CountAsync(ct);
        var items = await query.OrderByDescending(l => l.IssuedAtUtc)
            .Skip((p - 1) * s).Take(s)
            .Select(l => new { l.Id, l.DriverId, l.EventType, l.SubjectReference, l.Language, l.Subject, l.Status, l.IssuedAtUtc })
            .ToListAsync(ct);
        return ApiHelpers.Page(items, p, s, total);
    }

    private static async Task<IResult> GetLetter(Guid id, AppDbContext db, CancellationToken ct)
    {
        var letter = await db.Letters.AsNoTracking().FirstOrDefaultAsync(l => l.Id == id, ct);
        if (letter is null) return ApiProblems.NotFound();
        var attempts = await db.OutboxMessages.AsNoTracking()
            .Where(o => o.LetterId == id)
            .Select(o => new { o.Id, o.RecipientRole, o.RecipientEmail, o.Status, o.Attempts, o.LastError, o.SentAtUtc })
            .ToListAsync(ct);
        return Results.Ok(new { letter, attempts });
    }

    private static async Task<IResult> ResendLetter(
        Guid id, LetterResendRequest request, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var letter = await db.Letters.FirstOrDefaultAsync(l => l.Id == id, ct);
        if (letter is null) return ApiProblems.NotFound();
        var outbox = await db.OutboxMessages.Where(o => o.LetterId == id).ToListAsync(ct);
        foreach (var message in outbox)
        {
            message.Status = "pending";
            message.NextAttemptUtc = DateTime.UtcNow;
            message.LastError = null;
        }

        await db.SaveChangesAsync(ct);
        await ApiHelpers.AuditAsync(db, tenant, "Letter", letter.Id, "resend", null,
            new { request.Reason, outbox = outbox.Count }, ct);
        return Results.Accepted($"/api/v1/letters/{id}", new { letter.Id, queued = outbox.Count });
    }

    private static async Task<IResult> ListAudit(
        AppDbContext db, int? page, int? pageSize, CancellationToken ct)
    {
        var (p, s) = ApiHelpers.Page(page, pageSize);
        var query = db.AuditEntries.AsNoTracking();
        var total = await query.CountAsync(ct);
        var items = await query.OrderByDescending(a => a.OccurredUtc)
            .Skip((p - 1) * s).Take(s)
            .Select(a => new { a.Id, a.ActorId, a.Entity, a.EntityId, a.Action, a.OccurredUtc })
            .ToListAsync(ct);
        return ApiHelpers.Page(items, p, s, total);
    }

    private static object RuleDto(LetterRule rule) => new
    {
        rule.Id,
        rule.RuleKey,
        rule.Version,
        rule.Name,
        rule.EventType,
        rule.DocumentType,
        rule.Direction,
        rule.OffsetDays,
        rule.CoolDownDays,
        rule.TemplateCode,
        rule.LanguagePolicy,
        rule.RecipientRoles,
        rule.Status,
        rule.PublishedAtUtc,
        rule.DisabledAtUtc,
        rule.DisableReason
    };

    private static List<ValidationError> RuleErrors(RuleRequest request)
    {
        var errors = new List<ValidationError>();
        if (string.IsNullOrWhiteSpace(request.Name)) errors.Add(new("name", "Name is required."));
        if (!RuleEvents.All.Contains(request.EventType))
            errors.Add(new("eventType", "Use a known event type."));
        if (!DocumentTypes.All.Contains(request.DocumentType))
            errors.Add(new("documentType", "Use a known document type."));
        if (request.Direction is not ("before" or "after"))
            errors.Add(new("direction", "Use before or after."));
        if (string.IsNullOrWhiteSpace(request.TemplateCode))
            errors.Add(new("templateCode", "Template code is required."));
        if (string.IsNullOrWhiteSpace(request.RecipientRoles))
            errors.Add(new("recipientRoles", "At least one recipient role is required."));
        return errors;
    }
}
