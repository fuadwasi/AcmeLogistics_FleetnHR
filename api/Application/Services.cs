using System.Net;
using System.Text.RegularExpressions;
using Acme.Api.Domain;

namespace Acme.Api.Application;

public sealed record ValidationError(string Field, string Message);

public sealed record TemplateRenderResult(string Subject, string Body);

public sealed class TemplateRenderException(string message) : Exception(message);

public static class TemplateRenderer
{
    private static readonly Regex Placeholder =
        new(@"\{\{([A-Za-z][A-Za-z0-9_]*)\}\}", RegexOptions.Compiled);

    public static IReadOnlySet<string> AllowedPlaceholders(string eventType) =>
        eventType switch
        {
            RuleEvents.Warning => new HashSet<string>(StringComparer.Ordinal)
            {
                "DriverName", "DriverNameBn", "WarningDescription", "IncidentDate", "CompanyName"
            },
            _ => new HashSet<string>(StringComparer.Ordinal)
            {
                "DriverName", "DriverNameBn", "DocumentType", "DocumentNumber",
                "ExpiryDate", "VehicleRegistration", "CompanyName"
            }
        };

    public static TemplateRenderResult Render(
        string subjectTemplate,
        string bodyTemplate,
        IReadOnlyDictionary<string, string> values,
        string eventType)
    {
        var allowed = AllowedPlaceholders(eventType);
        return new TemplateRenderResult(
            RenderText(subjectTemplate, values, allowed),
            RenderText(bodyTemplate, values, allowed));
    }

    public static string RenderText(
        string template,
        IReadOnlyDictionary<string, string> values,
        IReadOnlySet<string> allowed)
    {
        return Placeholder.Replace(template, match =>
        {
            var name = match.Groups[1].Value;
            if (!allowed.Contains(name))
            {
                throw new TemplateRenderException($"Unknown placeholder '{name}'.");
            }

            if (!values.TryGetValue(name, out var value) || string.IsNullOrWhiteSpace(value))
            {
                throw new TemplateRenderException($"Missing value for placeholder '{name}'.");
            }

            return value;
        });
    }

    public static string RenderHtml(
        string subjectTemplate,
        string bodyTemplate,
        IReadOnlyDictionary<string, string> values,
        string eventType)
    {
        var rendered = Render(subjectTemplate, bodyTemplate, values, eventType);
        return WebUtility.HtmlEncode(rendered.Body);
    }
}

public static class RuleValidator
{
    private static readonly HashSet<string> Recipients =
        new(StringComparer.Ordinal) { "driver", "fleet_manager", "hr_officer" };

    public static IReadOnlyList<ValidationError> Validate(
        LetterRule rule,
        IReadOnlyCollection<LetterTemplate> templates)
    {
        var errors = new List<ValidationError>();

        if (string.IsNullOrWhiteSpace(rule.Name))
        {
            errors.Add(new("name", "Name is required."));
        }

        if (!RuleEvents.All.Contains(rule.EventType))
        {
            errors.Add(new("eventType", "Use licence_expiry, registration_expiry, insurance_expiry or warning."));
        }

        if (rule.Direction is not ("before" or "after"))
        {
            errors.Add(new("direction", "Use before or after."));
        }

        if (rule.OffsetDays is < 0 or > 180)
        {
            errors.Add(new("offsetDays", "Offset must be between 0 and 180 days."));
        }

        if (rule.CoolDownDays is < 1 or > 365)
        {
            errors.Add(new("coolDownDays", "Cool-down must be between 1 and 365 days."));
        }

        if (rule.LanguagePolicy != "driver_preferred")
        {
            errors.Add(new("languagePolicy", "Only driver_preferred is supported in v1."));
        }

        if (rule.EventType == RuleEvents.Warning)
        {
            if (rule.DocumentType != DocumentTypes.None)
            {
                errors.Add(new("documentType", "Warning rules use document type None."));
            }
        }
        else
        {
            var expected = rule.EventType switch
            {
                RuleEvents.LicenceExpiry => DocumentTypes.Licence,
                RuleEvents.RegistrationExpiry => DocumentTypes.Registration,
                RuleEvents.InsuranceExpiry => DocumentTypes.Insurance,
                _ => null
            };

            if (expected is not null && rule.DocumentType != expected)
            {
                errors.Add(new("documentType", $"Document type must be {expected} for this event."));
            }
        }

        var family = templates.Where(t => t.Code == rule.TemplateCode).ToList();
        foreach (var language in new[] { "en", "bn" })
        {
            var template = family
                .Where(t => t.Language == language)
                .OrderByDescending(t => t.Version)
                .FirstOrDefault();

            if (template is null)
            {
                errors.Add(new("templateCode", $"A {language} template is required."));
                continue;
            }

            if (!template.IsApproved)
            {
                errors.Add(new("templateCode", $"The {language} template is not approved."));
            }

            var allowed = TemplateRenderer.AllowedPlaceholders(rule.EventType);
            foreach (var (field, text) in new[]
                     {
                         ("subjectTemplate", template.SubjectTemplate),
                         ("bodyTemplate", template.BodyTemplate)
                     })
            {
                foreach (Match match in Regex.Matches(text, @"\{\{([A-Za-z][A-Za-z0-9_]*)\}\}"))
                {
                    var name = match.Groups[1].Value;
                    if (!allowed.Contains(name))
                    {
                        errors.Add(new(field, $"Unknown placeholder '{name}' in the {language} template."));
                    }
                }
            }
        }

        var recipients = rule.RecipientRoles
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .ToList();
        if (recipients.Count == 0)
        {
            errors.Add(new("recipientRoles", "At least one recipient role is required."));
        }

        foreach (var recipient in recipients.Where(recipient => !Recipients.Contains(recipient)))
        {
            errors.Add(new("recipientRoles", $"Unknown recipient role '{recipient}'."));
        }

        return errors;
    }
}

public sealed record LetterCandidate(
    Guid DriverId,
    string DriverName,
    string DriverNameBn,
    Guid DocumentId,
    string DocumentType,
    string DocumentNumber,
    DateOnly ExpiryDate,
    string SubjectReference,
    DateOnly FireDate,
    string Language,
    string TemplateCode,
    bool WouldSend,
    bool Suppressed,
    string Reason,
    DateOnly? LiftDate,
    Guid? VehicleId = null,
    string VehicleRegistration = "");

public static class LetterEvaluator
{
    public static LetterCandidate Evaluate(
        LetterRule rule,
        Driver driver,
        Document document,
        IReadOnlyCollection<Letter> letters,
        IReadOnlyCollection<LetterSuppression> suppressions,
        string vehicleRegistration,
        string companyName,
        DateOnly evaluationDate)
    {
        var fireDate = DhakaClock.FireDate(document.ExpiryDate, rule.Direction, rule.OffsetDays);
        var subjectReference =
            $"{document.DocumentType}:{document.Number}:{document.IssueDate:yyyy-MM-dd}";
        var language = driver.PreferredLanguage == "bn" ? "bn" : "en";

        var exactLetter = letters
            .Where(l => l.DriverId == driver.Id && l.RuleKey == rule.RuleKey &&
                        l.SubjectReference == subjectReference)
            .OrderByDescending(l => l.IssuedAtUtc)
            .FirstOrDefault();

        if (exactLetter is not null)
        {
            return new LetterCandidate(
                driver.Id, driver.NameEn, driver.NameBn, document.Id, document.DocumentType,
                document.Number, document.ExpiryDate, subjectReference, fireDate, language,
                rule.TemplateCode, false, true, "A letter already exists for this rule and subject reference.",
                DhakaClock.DhakaDate(exactLetter.IssuedAtUtc).AddDays(rule.CoolDownDays));
        }

        var coolDownStart = evaluationDate.AddDays(-rule.CoolDownDays);
        var recentLetter = letters
            .Where(l => l.DriverId == driver.Id &&
                        l.EventType == rule.EventType &&
                        l.SubjectReference == subjectReference &&
                        DhakaClock.DhakaDate(l.IssuedAtUtc) >= coolDownStart)
            .OrderByDescending(l => l.IssuedAtUtc)
            .FirstOrDefault();

        if (recentLetter is not null)
        {
            var lift = DhakaClock.DhakaDate(recentLetter.IssuedAtUtc).AddDays(rule.CoolDownDays);
            return new LetterCandidate(
                driver.Id, driver.NameEn, driver.NameBn, document.Id, document.DocumentType,
                document.Number, document.ExpiryDate, subjectReference, fireDate, language,
                rule.TemplateCode, false, true,
                "Inside the cool-down for the same driver, letter event and subject reference.", lift);
        }

        var recentSuppression = suppressions
            .Where(s => s.DriverId == driver.Id &&
                        s.EventType == rule.EventType &&
                        s.SubjectReference == subjectReference &&
                        DhakaClock.DhakaDate(s.EvaluatedAtUtc) >= coolDownStart)
            .OrderByDescending(s => s.EvaluatedAtUtc)
            .FirstOrDefault();

        if (recentSuppression is not null)
        {
            return new LetterCandidate(
                driver.Id, driver.NameEn, driver.NameBn, document.Id, document.DocumentType,
                document.Number, document.ExpiryDate, subjectReference, fireDate, language,
                rule.TemplateCode, false, true, recentSuppression.Reason, recentSuppression.LiftDate);
        }

        if (evaluationDate < fireDate)
        {
            return new LetterCandidate(
                driver.Id, driver.NameEn, driver.NameBn, document.Id, document.DocumentType,
                document.Number, document.ExpiryDate, subjectReference, fireDate, language,
                rule.TemplateCode, false, false,
                $"Fire date {fireDate:yyyy-MM-dd} has not arrived.", null);
        }

        return new LetterCandidate(
            driver.Id, driver.NameEn, driver.NameBn, document.Id, document.DocumentType,
            document.Number, document.ExpiryDate, subjectReference, fireDate, language,
            rule.TemplateCode, true, false,
            $"Fire date {fireDate:yyyy-MM-dd} has arrived and no letter exists.", null);
    }
}
