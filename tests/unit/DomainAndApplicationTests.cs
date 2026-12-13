using Acme.Api.Application;
using Acme.Api.Domain;

namespace Acme.UnitTests;

public sealed class DomainAndApplicationTests
{
    private static readonly Guid TenantId = Guid.Parse("11111111-1111-1111-1111-111111111111");

    private static Driver Driver(string language = "en") => new()
    {
        TenantId = TenantId,
        Code = "D-1",
        NameEn = "Karim Ahmed",
        NameBn = "করিম আহমেদ",
        LicenceNumber = "LIC-1",
        PreferredLanguage = language,
        IsActive = true
    };

    private static Vehicle Vehicle() => new()
    {
        TenantId = TenantId,
        Registration = "DHAKA-TRUCK-17",
        Make = "Volvo",
        Model = "FH",
        Year = 2022,
        IsActive = true
    };

    private static Document Document(
        Guid? driverId,
        Guid? vehicleId,
        string type,
        DateOnly issue,
        DateOnly expiry,
        string number = "DOC-1") => new()
        {
            TenantId = TenantId,
            DriverId = driverId,
            VehicleId = vehicleId,
            DocumentType = type,
            Number = number,
            IssueDate = issue,
            ExpiryDate = expiry,
            IsActive = true
        };

    private static List<Document> ValidDocuments(Driver driver, Vehicle vehicle, DateOnly expiry) =>
    [
        Document(driver.Id, null, DocumentTypes.Licence, expiry.AddYears(-1), expiry, "LIC-1"),
        Document(null, vehicle.Id, DocumentTypes.Registration, expiry.AddYears(-1), expiry, "REG-1"),
        Document(null, vehicle.Id, DocumentTypes.Insurance, expiry.AddYears(-1), expiry, "POL-1")
    ];

    [Fact]
    public void Eligibility_WhenDocumentExpiresTodayDhaka_IsValid()
    {
        var driver = Driver();
        var vehicle = Vehicle();
        var docs = ValidDocuments(driver, vehicle, new DateOnly(2026, 12, 11));

        var result = EligibilityService.Evaluate(
            driver, vehicle, docs, new DateTime(2026, 12, 11, 12, 0, 0, DateTimeKind.Utc));

        Assert.True(result.IsEligible);
        Assert.All(result.Documents, d => Assert.NotEqual("expired", d.Status));
    }

    [Fact]
    public void Eligibility_WhenDocumentExpiredAtMidnightDhaka_IsBlocked()
    {
        var driver = Driver();
        var vehicle = Vehicle();
        var docs = ValidDocuments(driver, vehicle, new DateOnly(2026, 12, 11));

        var result = EligibilityService.Evaluate(
            driver, vehicle, docs, new DateTime(2026, 12, 11, 18, 0, 0, DateTimeKind.Utc));

        Assert.False(result.IsEligible);
        Assert.Equal("DOCUMENT_EXPIRED", result.FailureCode);
        Assert.Contains(result.Documents, d => d.Status == "expired");
    }

    [Fact]
    public void Eligibility_WhenExpiryMissing_IsBlockedAsInvalid()
    {
        var driver = Driver();
        var vehicle = Vehicle();
        var docs = new List<Document>
        {
            Document(null, vehicle.Id, DocumentTypes.Registration, new DateOnly(2026, 1, 1), new DateOnly(2027, 1, 1), "REG-1"),
            Document(null, vehicle.Id, DocumentTypes.Insurance, new DateOnly(2026, 1, 1), new DateOnly(2027, 1, 1), "POL-1")
        };

        var result = EligibilityService.Evaluate(
            driver, vehicle, docs, new DateTime(2026, 12, 11, 12, 0, 0, DateTimeKind.Utc));

        Assert.False(result.IsEligible);
        Assert.Contains(result.Documents, d => d.Type == DocumentTypes.Licence && d.Status == "missing");
    }

    [Fact]
    public void Eligibility_WhenExpiryFuture_IsValid()
    {
        var driver = Driver();
        var vehicle = Vehicle();
        var docs = ValidDocuments(driver, vehicle, new DateOnly(2027, 6, 30));

        var result = EligibilityService.Evaluate(
            driver, vehicle, docs, new DateTime(2026, 12, 11, 12, 0, 0, DateTimeKind.Utc));

        Assert.True(result.IsEligible);
    }

    [Fact]
    public void Eligibility_WhenExpiryNotAfterIssue_IsBlockedAsInvalid()
    {
        var driver = Driver();
        var vehicle = Vehicle();
        var docs = new List<Document>
        {
            Document(driver.Id, null, DocumentTypes.Licence, new DateOnly(2026, 12, 11), new DateOnly(2026, 12, 11), "LIC-1"),
            Document(null, vehicle.Id, DocumentTypes.Registration, new DateOnly(2026, 1, 1), new DateOnly(2027, 1, 1), "REG-1"),
            Document(null, vehicle.Id, DocumentTypes.Insurance, new DateOnly(2026, 1, 1), new DateOnly(2027, 1, 1), "POL-1")
        };

        var result = EligibilityService.Evaluate(
            driver, vehicle, docs, new DateTime(2026, 12, 11, 12, 0, 0, DateTimeKind.Utc));

        Assert.False(result.IsEligible);
        Assert.Contains(result.Documents, d => d.Status == "invalid");
    }

    [Fact]
    public void Eligibility_WhenIssueDateFuture_IsBlockedAsInvalid()
    {
        var driver = Driver();
        var vehicle = Vehicle();
        var docs = new List<Document>
        {
            Document(driver.Id, null, DocumentTypes.Licence, new DateOnly(2027, 1, 1), new DateOnly(2028, 1, 1), "LIC-1"),
            Document(null, vehicle.Id, DocumentTypes.Registration, new DateOnly(2026, 1, 1), new DateOnly(2027, 1, 1), "REG-1"),
            Document(null, vehicle.Id, DocumentTypes.Insurance, new DateOnly(2026, 1, 1), new DateOnly(2027, 1, 1), "POL-1")
        };

        var result = EligibilityService.Evaluate(
            driver, vehicle, docs, new DateTime(2026, 12, 11, 12, 0, 0, DateTimeKind.Utc));

        Assert.False(result.IsEligible);
        Assert.Contains(result.Documents, d => d.Status == "invalid");
    }

    [Fact]
    public void Eligibility_WhenServerInUtc_EvaluatesInDhaka()
    {
        var driver = Driver();
        var vehicle = Vehicle();
        var docs = ValidDocuments(driver, vehicle, new DateOnly(2026, 12, 11));

        var result = EligibilityService.Evaluate(
            driver, vehicle, docs, new DateTime(2026, 12, 11, 18, 0, 0, DateTimeKind.Utc));

        Assert.Equal(new DateOnly(2026, 12, 12), result.CheckedAtDhaka);
        Assert.False(result.IsEligible);
    }

    [Fact]
    public void Eligibility_WhenLicenceExpired_ReturnsDocumentExpired()
    {
        var driver = Driver();
        var vehicle = Vehicle();
        var docs = new List<Document>
        {
            Document(driver.Id, null, DocumentTypes.Licence, new DateOnly(2025, 1, 1), new DateOnly(2026, 12, 10), "LIC-1"),
            Document(null, vehicle.Id, DocumentTypes.Registration, new DateOnly(2026, 1, 1), new DateOnly(2027, 1, 1), "REG-1"),
            Document(null, vehicle.Id, DocumentTypes.Insurance, new DateOnly(2026, 1, 1), new DateOnly(2027, 1, 1), "POL-1")
        };

        var result = EligibilityService.Evaluate(
            driver, vehicle, docs, new DateTime(2026, 12, 11, 12, 0, 0, DateTimeKind.Utc));

        Assert.False(result.IsEligible);
        Assert.Contains(result.Documents, d => d.Type == DocumentTypes.Licence && d.Status == "expired");
    }

    [Fact]
    public void Eligibility_WhenRegistrationExpired_ReturnsDocumentExpired()
    {
        var driver = Driver();
        var vehicle = Vehicle();
        var docs = new List<Document>
        {
            Document(driver.Id, null, DocumentTypes.Licence, new DateOnly(2026, 1, 1), new DateOnly(2027, 1, 1), "LIC-1"),
            Document(null, vehicle.Id, DocumentTypes.Registration, new DateOnly(2025, 1, 1), new DateOnly(2026, 12, 10), "REG-1"),
            Document(null, vehicle.Id, DocumentTypes.Insurance, new DateOnly(2026, 1, 1), new DateOnly(2027, 1, 1), "POL-1")
        };

        var result = EligibilityService.Evaluate(
            driver, vehicle, docs, new DateTime(2026, 12, 11, 12, 0, 0, DateTimeKind.Utc));

        Assert.False(result.IsEligible);
        Assert.Contains(result.Documents, d => d.Type == DocumentTypes.Registration && d.Status == "expired");
    }

    [Fact]
    public void Eligibility_WhenInsuranceExpired_ReturnsDocumentExpired()
    {
        var driver = Driver();
        var vehicle = Vehicle();
        var docs = new List<Document>
        {
            Document(driver.Id, null, DocumentTypes.Licence, new DateOnly(2026, 1, 1), new DateOnly(2027, 1, 1), "LIC-1"),
            Document(null, vehicle.Id, DocumentTypes.Registration, new DateOnly(2026, 1, 1), new DateOnly(2027, 1, 1), "REG-1"),
            Document(null, vehicle.Id, DocumentTypes.Insurance, new DateOnly(2025, 1, 1), new DateOnly(2026, 12, 10), "POL-1")
        };

        var result = EligibilityService.Evaluate(
            driver, vehicle, docs, new DateTime(2026, 12, 11, 12, 0, 0, DateTimeKind.Utc));

        Assert.False(result.IsEligible);
        Assert.Contains(result.Documents, d => d.Type == DocumentTypes.Insurance && d.Status == "expired");
    }

    [Fact]
    public void TemplateRender_WhenPlaceholderUnknown_FailsWithoutLetter()
    {
        var values = new Dictionary<string, string> { ["DriverName"] = "Karim" };
        Assert.Throws<TemplateRenderException>(() =>
            TemplateRenderer.Render("Subject", "Dear {{Unknown}}", values, RuleEvents.InsuranceExpiry));
    }

    [Fact]
    public void TemplateRender_WhenValueMissing_FailsWithoutLetter()
    {
        var values = new Dictionary<string, string>();
        Assert.Throws<TemplateRenderException>(() =>
            TemplateRenderer.Render("Subject", "Dear {{DriverName}}", values, RuleEvents.InsuranceExpiry));
    }

    [Fact]
    public void TemplateRender_WhenScriptContent_IsEncodedNotExecuted()
    {
        var values = new Dictionary<string, string> { ["DriverName"] = "Karim" };
        var html = TemplateRenderer.RenderHtml(
            "Subject",
            "<script>alert(1)</script> {{DriverName}}",
            values,
            RuleEvents.InsuranceExpiry);
        Assert.Contains("&lt;script&gt;", html);
        Assert.DoesNotContain("<script>", html);
    }

    [Fact]
    public void TemplateRender_WhenEnglishAndBangla_RendersBothCompletely()
    {
        var values = new Dictionary<string, string>
        {
            ["DriverName"] = "Karim",
            ["DriverNameBn"] = "করিম",
            ["DocumentNumber"] = "POL-1",
            ["ExpiryDate"] = "2026-12-31",
            ["VehicleRegistration"] = "DHAKA-TRUCK-17"
        };
        var en = TemplateRenderer.Render("Insurance", "Dear {{DriverName}}", values, RuleEvents.InsuranceExpiry);
        var bn = TemplateRenderer.Render("বীমা", "প্রিয় {{DriverNameBn}}", values, RuleEvents.InsuranceExpiry);
        Assert.Contains("Karim", en.Body);
        Assert.Contains("করিম", bn.Body);
    }

    [Fact]
    public void RulePublish_WhenBanglaTemplateMissing_IsRefused()
    {
        var rule = Rule();
        var templates = new List<LetterTemplate>
        {
            Template(rule.TemplateCode, "en")
        };

        var errors = RuleValidator.Validate(rule, templates);

        Assert.Contains(errors, e => e.Field == "templateCode" && e.Message.Contains("bn"));
    }

    [Fact]
    public void RulePublish_WhenEnglishTemplateMissing_IsRefused()
    {
        var rule = Rule();
        var templates = new List<LetterTemplate>
        {
            Template(rule.TemplateCode, "bn")
        };

        var errors = RuleValidator.Validate(rule, templates);

        Assert.Contains(errors, e => e.Field == "templateCode" && e.Message.Contains("en"));
    }

    [Fact]
    public void RuleEvaluation_WhenLetterInsideCoolDown_IsSuppressed()
    {
        var driver = Driver();
        var document = Document(driver.Id, null, DocumentTypes.Licence, new DateOnly(2026, 1, 1), new DateOnly(2026, 12, 31), "LIC-1");
        var rule = Rule(RuleEvents.LicenceExpiry, DocumentTypes.Licence, "LICENCE_WARNING");
        var letter = new Letter
        {
            TenantId = TenantId,
            DriverId = driver.Id,
            RuleKey = rule.RuleKey,
            EventType = rule.EventType,
            SubjectReference = "licence:LIC-1:2026-01-01",
            IssuedAtUtc = new DateTime(2026, 12, 10, 12, 0, 0, DateTimeKind.Utc)
        };

        var candidate = LetterEvaluator.Evaluate(
            rule, driver, document, [letter], [], "DHAKA-TRUCK-17", "Acme Logistics",
            new DateOnly(2026, 12, 12));

        Assert.True(candidate.Suppressed);
        Assert.False(candidate.WouldSend);
    }

    [Fact]
    public void RuleEvaluation_WhenDocumentRerecordedWithSameBusinessKey_DoesNotCreateNewEpisode()
    {
        var driver = Driver();
        var document = Document(driver.Id, null, DocumentTypes.Licence, new DateOnly(2026, 1, 1), new DateOnly(2026, 12, 31), "LIC-1");
        var rule = Rule(RuleEvents.LicenceExpiry, DocumentTypes.Licence, "LICENCE_WARNING");
        var letter = new Letter
        {
            TenantId = TenantId,
            DriverId = driver.Id,
            RuleKey = rule.RuleKey,
            EventType = rule.EventType,
            SubjectReference = "licence:LIC-1:2026-01-01",
            IssuedAtUtc = new DateTime(2026, 12, 10, 12, 0, 0, DateTimeKind.Utc)
        };

        var candidate = LetterEvaluator.Evaluate(
            rule, driver, document, [letter], [], "DHAKA-TRUCK-17", "Acme Logistics",
            new DateOnly(2026, 12, 20));

        Assert.True(candidate.Suppressed);
    }

    [Fact]
    public void RuleEvaluation_WhenSubjectReferenceChanges_SendsNewLetterInsideCoolDown()
    {
        var driver = Driver();
        var document = Document(driver.Id, null, DocumentTypes.Licence, new DateOnly(2026, 6, 1), new DateOnly(2027, 6, 30), "LIC-1");
        var rule = Rule(RuleEvents.LicenceExpiry, DocumentTypes.Licence, "LICENCE_WARNING");
        var oldLetter = new Letter
        {
            TenantId = TenantId,
            DriverId = driver.Id,
            RuleKey = rule.RuleKey,
            EventType = rule.EventType,
            SubjectReference = "licence:LIC-1:2026-01-01",
            IssuedAtUtc = new DateTime(2026, 12, 10, 12, 0, 0, DateTimeKind.Utc)
        };

        var candidate = LetterEvaluator.Evaluate(
            rule, driver, document, [oldLetter], [], "DHAKA-TRUCK-17", "Acme Logistics",
            new DateOnly(2027, 6, 20));

        Assert.False(candidate.Suppressed);
        Assert.True(candidate.WouldSend);
    }

    [Fact]
    public void RuleEvaluation_WhenFireDateFallsOnWeekend_SendsNextWorkingDay()
    {
        var friday = new DateOnly(2026, 12, 4);
        var expectedSunday = new DateOnly(2026, 12, 6);
        Assert.Equal(expectedSunday, DhakaClock.FireDate(friday.AddDays(14), "before", 14));
    }

    private static LetterRule Rule(
        string eventType = RuleEvents.InsuranceExpiry,
        string documentType = DocumentTypes.Insurance,
        string templateCode = "INSURANCE_WARNING") => new()
        {
            TenantId = TenantId,
            Name = "Insurance expiry warning",
            EventType = eventType,
            DocumentType = documentType,
            Direction = "before",
            OffsetDays = 14,
            CoolDownDays = 30,
            TemplateCode = templateCode,
            LanguagePolicy = "driver_preferred",
            RecipientRoles = "driver,fleet_manager",
            Status = RuleStatuses.Draft
        };

    private static LetterTemplate Template(string code, string language) => new()
    {
        TenantId = TenantId,
        Code = code,
        Language = language,
        Version = 1,
        SubjectTemplate = "Subject",
        BodyTemplate = "Dear {{DriverName}}",
        IsApproved = true
    };
}
