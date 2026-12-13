using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Acme.Api.Domain;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace Acme.Api.Infrastructure;

public sealed class TokenService(IConfiguration configuration)
{
    private readonly IConfiguration _configuration = configuration;

    public string CreateAccessToken(User user, Tenant tenant)
    {
        var key = _configuration["JWT:SigningKey"] ?? "ChangeMe_UseA32ByteMinimumKey_123456";
        var issuer = _configuration["JWT:Issuer"] ?? "acme-logistics";
        var audience = _configuration["JWT:Audience"] ?? "acme-logistics-web";

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new(ClaimTypes.Email, user.Email),
            new(ClaimTypes.Name, user.Name),
            new(ClaimTypes.Role, user.Role),
            new("tenant_id", user.TenantId.ToString()),
            new("tenant_code", tenant.Code),
            new("tenant_name", tenant.Name)
        };

        var credentials = new SigningCredentials(
            new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key)),
            SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer,
            audience,
            claims,
            expires: DateTime.UtcNow.AddMinutes(15),
            signingCredentials: credentials);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    public (string raw, string hash) CreateRefreshToken()
    {
        var raw = Convert.ToBase64String(RandomNumberGenerator.GetBytes(64));
        return (raw, Hash(raw));
    }

    public static string Hash(string value) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value)));
}

public static class Seed
{
    public static async Task RunAsync(AppDbContext db, CancellationToken cancellationToken = default)
    {
        if (db.Tenants.Any())
        {
            await BackfillEmployeeIdsAsync(db, cancellationToken);
            await BackfillTripRoutesAsync(db, cancellationToken);
            await EnsureWarningRuleAsync(db, cancellationToken);
            return;
        }

        var hasher = new PasswordHasher<User>();
        var today = DhakaClock.TodayDhaka;

        var tenants = new[]
        {
            new Tenant { Code = "ACME", Name = "Acme Logistics", DefaultLanguage = "en" },
            new Tenant { Code = "NORTH", Name = "North Freight", DefaultLanguage = "bn" },
            new Tenant { Code = "SOUTH", Name = "South Cargo", DefaultLanguage = "en" }
        };
        db.Tenants.AddRange(tenants);
        await db.SaveChangesAsync(cancellationToken);

        var users = new List<User>();
        foreach (var tenant in tenants)
        {
            users.AddRange(
            [
                NewUser(tenant, "admin@acme.example", "Admin@12345", Roles.PlatformAdmin, "Platform Admin"),
                NewUser(tenant, "company@acme.example", "Company@12345", Roles.CompanyAdmin, "Company Admin"),
                NewUser(tenant, "fleet@acme.example", "Fleet@12345", Roles.FleetManager, "Fleet Manager"),
                NewUser(tenant, "hr@acme.example", "Hr@12345", Roles.HrOfficer, "HR Officer"),
                NewUser(tenant, "driver@acme.example", "Driver@12345", Roles.Driver, "Karim Ahmed")
            ]);
        }

        var employeeSequence = new Dictionary<Guid, int>();
        foreach (var user in users)
        {
            var next = employeeSequence.GetValueOrDefault(user.TenantId) + 1;
            employeeSequence[user.TenantId] = next;
            var tenantCode = tenants.First(t => t.Id == user.TenantId).Code;
            user.EmployeeId = $"EMP-{tenantCode}-{next:000}";
            user.PasswordHash = hasher.HashPassword(user, user.PasswordHash);
        }

        db.Users.AddRange(users);
        await db.SaveChangesAsync(cancellationToken);

        var drivers = new List<Driver>();
        var vehicles = new List<Vehicle>();
        var documents = new List<Document>();

        foreach (var tenant in tenants)
        {
            for (var i = 0; i < 110; i++)
            {
                var name = i % 2 == 0 ? $"Karim Ahmed {i + 1}" : $"Jamal Hossain {i + 1}";
                var bangla = i % 2 == 0 ? $"করিম আহমেদ {i + 1}" : $"জামাল হোসেন {i + 1}";
                var driver = new Driver
                {
                    TenantId = tenant.Id,
                    Code = $"D-{tenant.Code}-{i + 1:000}",
                    NameEn = name,
                    NameBn = bangla,
                    Phone = $"+8801700{i:000000}",
                    Email = i == 0
                        ? "driver@acme.example"
                        : $"driver{i + 1}@{tenant.Code.ToLowerInvariant()}.example",
                    LicenceNumber = $"LIC-{tenant.Code}-{i + 1:0000}",
                    PreferredLanguage = i % 3 == 0 ? "en" : "bn",
                    IsActive = true
                };
                drivers.Add(driver);
            }

            for (var i = 0; i < 80; i++)
            {
                var vehicle = new Vehicle
                {
                    TenantId = tenant.Id,
                    Registration = $"DHAKA-{tenant.Code}-{i + 1:000}",
                    Make = i % 2 == 0 ? "Volvo" : "Scania",
                    Model = i % 2 == 0 ? "FH" : "R",
                    Year = 2018 + (i % 8),
                    IsActive = true
                };
                vehicles.Add(vehicle);
            }
        }

        db.Drivers.AddRange(drivers);
        db.Vehicles.AddRange(vehicles);
        await db.SaveChangesAsync(cancellationToken);

        for (var i = 0; i < drivers.Count; i++)
        {
            var driver = drivers[i];
            var expiry = i % 7 == 0 ? today.AddDays(-1)
                : i % 7 == 1 ? today
                : today.AddDays(120 + (i % 300));
            documents.Add(new Document
            {
                TenantId = driver.TenantId,
                DriverId = driver.Id,
                DocumentType = DocumentTypes.Licence,
                Number = driver.LicenceNumber,
                IssueDate = expiry.AddYears(-2).AddDays(-1),
                ExpiryDate = expiry,
                IsActive = true
            });
        }

        for (var i = 0; i < vehicles.Count; i++)
        {
            var vehicle = vehicles[i];
            var registrationExpiry = i % 11 == 0 ? today.AddDays(-2)
                : i % 11 == 1 ? today.AddDays(20)
                : today.AddDays(200 + (i % 300));
            var insuranceExpiry = i % 9 == 0 ? today.AddDays(-1)
                : i % 9 == 1 ? today.AddDays(10)
                : today.AddDays(180 + (i % 300));

            documents.Add(new Document
            {
                TenantId = vehicle.TenantId,
                VehicleId = vehicle.Id,
                DocumentType = DocumentTypes.Registration,
                Number = $"REG-{vehicle.Registration}",
                IssueDate = registrationExpiry.AddYears(-2).AddDays(-1),
                ExpiryDate = registrationExpiry,
                IsActive = true
            });
            documents.Add(new Document
            {
                TenantId = vehicle.TenantId,
                VehicleId = vehicle.Id,
                DocumentType = DocumentTypes.Insurance,
                Number = $"POL-{vehicle.Registration}",
                IssueDate = insuranceExpiry.AddYears(-1).AddDays(-1),
                ExpiryDate = insuranceExpiry,
                IsActive = true
            });
        }

        db.Documents.AddRange(documents);
        await db.SaveChangesAsync(cancellationToken);

        foreach (var tenant in tenants)
        {
            await SeedTemplatesAndRulesAsync(db, tenant, cancellationToken);
        }

        var firstTenant = tenants[0];
        var firstTrip = new Trip
        {
            TenantId = firstTenant.Id,
            Reference = "TRIP-2026-1213-01",
            Origin = "Dhaka Depot",
            Destination = "Chattogram",
            RouteNotes = "Via Cumilla; 264 km",
            Status = TripStatuses.Planned,
            PlannedStartUtc = DateTime.UtcNow.AddHours(4),
            PlannedEndUtc = DateTime.UtcNow.AddHours(12)
        };
        db.Trips.Add(firstTrip);
        await db.SaveChangesAsync(cancellationToken);
        await EnsureWarningRuleAsync(db, cancellationToken);
    }

    private static async Task EnsureWarningRuleAsync(AppDbContext db, CancellationToken ct)
    {
        var tenants = await db.Tenants.IgnoreQueryFilters().ToListAsync(ct);
        var created = false;
        foreach (var tenant in tenants)
        {
            var exists = await db.LetterRules.IgnoreQueryFilters()
                .AnyAsync(r => r.TenantId == tenant.Id && r.EventType == RuleEvents.Warning, ct);
            if (exists) continue;

            var rule = new LetterRule
            {
                TenantId = tenant.Id,
                RuleKey = Guid.NewGuid(),
                Version = 1,
                Name = "Driver warning",
                EventType = RuleEvents.Warning,
                DocumentType = DocumentTypes.None,
                Direction = "before",
                OffsetDays = 0,
                CoolDownDays = 30,
                TemplateCode = "DRIVER_WARNING",
                LanguagePolicy = "driver_preferred",
                RecipientRoles = "driver,fleet_manager",
                Status = RuleStatuses.Published,
                PublishedAtUtc = DateTime.UtcNow
            };
            db.LetterRules.Add(rule);
            foreach (var language in new[] { "en", "bn" })
            {
                db.LetterRuleConflictKeys.Add(new LetterRuleConflictKey
                {
                    TenantId = tenant.Id,
                    RuleId = rule.Id,
                    EventType = rule.EventType,
                    DocumentType = rule.DocumentType,
                    TemplateCode = rule.TemplateCode,
                    Language = language,
                    IsActive = true
                });
            }
            created = true;
        }

        if (created)
        {
            await db.SaveChangesAsync(ct);
        }
    }

    private static async Task BackfillTripRoutesAsync(AppDbContext db, CancellationToken ct)
    {
        var missing = await db.Trips.IgnoreQueryFilters()
            .Where(t => t.Origin == null || t.Destination == null)
            .ToListAsync(ct);
        if (missing.Count == 0)
        {
            return;
        }

        foreach (var trip in missing)
        {
            trip.Origin ??= "Dhaka Depot";
            trip.Destination ??= "Chattogram";
        }

        await db.SaveChangesAsync(ct);
    }

    private static async Task BackfillEmployeeIdsAsync(AppDbContext db, CancellationToken ct)
    {
        var missing = await db.Users.IgnoreQueryFilters()
            .Where(u => u.EmployeeId == null)
            .ToListAsync(ct);
        if (missing.Count == 0)
        {
            return;
        }

        var tenantCodes = await db.Tenants.IgnoreQueryFilters()
            .ToDictionaryAsync(t => t.Id, t => t.Code, ct);
        var taken = new HashSet<string>(
            await db.Users.IgnoreQueryFilters()
                .Where(u => u.EmployeeId != null)
                .Select(u => u.EmployeeId!)
                .ToListAsync(ct),
            StringComparer.OrdinalIgnoreCase);

        foreach (var group in missing.GroupBy(u => u.TenantId))
        {
            var code = tenantCodes.GetValueOrDefault(group.Key, "CO");
            var sequence = 0;
            foreach (var user in group.OrderBy(u => u.CreatedAtUtc).ThenBy(u => u.Email))
            {
                string candidate;
                do
                {
                    sequence++;
                    candidate = $"EMP-{code}-{sequence:000}";
                }
                while (taken.Contains(candidate));

                user.EmployeeId = candidate;
                taken.Add(candidate);
            }
        }

        await db.SaveChangesAsync(ct);
    }

    private static User NewUser(Tenant tenant, string email, string password, string role, string name) =>
        new()
        {
            TenantId = tenant.Id,
            Email = email,
            PasswordHash = password,
            Role = role,
            Name = name,
            IsActive = true
        };

    private static async Task SeedTemplatesAndRulesAsync(
        AppDbContext db,
        Tenant tenant,
        CancellationToken cancellationToken)
    {
        var templates = new[]
        {
            Template(tenant.Id, "INSURANCE_WARNING", "en",
                "Insurance expiry warning",
                "Dear {{DriverName}}, your insurance {{DocumentNumber}} for {{VehicleRegistration}} expires on {{ExpiryDate}}. Please renew it."),
            Template(tenant.Id, "INSURANCE_WARNING", "bn",
                "বীমা মেয়াদ শেষের সতর্কতা",
                "প্রিয় {{DriverNameBn}}, আপনার বীমা {{DocumentNumber}} ({{VehicleRegistration}}) আগামী {{ExpiryDate}} তারিখে শেষ হবে। অনুগ্রহ করে নবায়ন করুন।"),
            Template(tenant.Id, "LICENCE_WARNING", "en",
                "Licence expiry warning",
                "Dear {{DriverName}}, your licence {{DocumentNumber}} expires on {{ExpiryDate}}. Please renew it."),
            Template(tenant.Id, "LICENCE_WARNING", "bn",
                "লাইসেন্স মেয়াদ শেষের সতর্কতা",
                "প্রিয় {{DriverNameBn}}, আপনার লাইসেন্স {{DocumentNumber}} আগামী {{ExpiryDate}} তারিখে শেষ হবে। অনুগ্রহ করে নবায়ন করুন।"),
            Template(tenant.Id, "REGISTRATION_WARNING", "en",
                "Registration expiry warning",
                "Dear {{DriverName}}, the registration {{DocumentNumber}} for {{VehicleRegistration}} expires on {{ExpiryDate}}."),
            Template(tenant.Id, "REGISTRATION_WARNING", "bn",
                "রেজিস্ট্রেশন মেয়াদ শেষের সতর্কতা",
                "প্রিয় {{DriverNameBn}}, {{VehicleRegistration}} এর রেজিস্ট্রেশন {{DocumentNumber}} আগামী {{ExpiryDate}} তারিখে শেষ হবে।"),
            Template(tenant.Id, "DRIVER_WARNING", "en",
                "Warning letter",
                "Dear {{DriverName}}, this is a warning about {{WarningDescription}} on {{IncidentDate}}."),
            Template(tenant.Id, "DRIVER_WARNING", "bn",
                "সতর্কবার্তা",
                "প্রিয় {{DriverNameBn}}, {{IncidentDate}} তারিখে {{WarningDescription}} সম্পর্কে এটি একটি সতর্কবার্তা।")
        };
        db.LetterTemplates.AddRange(templates);
        await db.SaveChangesAsync(cancellationToken);

        var insuranceRule = new LetterRule
        {
            TenantId = tenant.Id,
            Name = "Insurance expiry warning",
            EventType = RuleEvents.InsuranceExpiry,
            DocumentType = DocumentTypes.Insurance,
            Direction = "before",
            OffsetDays = 14,
            CoolDownDays = 30,
            TemplateCode = "INSURANCE_WARNING",
            RecipientRoles = "driver,fleet_manager",
            Status = RuleStatuses.Published,
            PublishedAtUtc = DateTime.UtcNow
        };
        var licenceRule = new LetterRule
        {
            TenantId = tenant.Id,
            Name = "Licence expiry warning",
            EventType = RuleEvents.LicenceExpiry,
            DocumentType = DocumentTypes.Licence,
            Direction = "before",
            OffsetDays = 14,
            CoolDownDays = 30,
            TemplateCode = "LICENCE_WARNING",
            RecipientRoles = "driver,hr_officer",
            Status = RuleStatuses.Published,
            PublishedAtUtc = DateTime.UtcNow
        };
        db.LetterRules.AddRange(insuranceRule, licenceRule);
        await db.SaveChangesAsync(cancellationToken);

        foreach (var rule in new[] { insuranceRule, licenceRule })
        {
            foreach (var language in new[] { "en", "bn" })
            {
                db.LetterRuleConflictKeys.Add(new LetterRuleConflictKey
                {
                    TenantId = tenant.Id,
                    RuleId = rule.Id,
                    EventType = rule.EventType,
                    DocumentType = rule.DocumentType,
                    TemplateCode = rule.TemplateCode,
                    Language = language,
                    IsActive = true
                });
            }
        }

        await db.SaveChangesAsync(cancellationToken);
    }

    private static LetterTemplate Template(
        Guid tenantId, string code, string language, string subject, string body) =>
        new()
        {
            TenantId = tenantId,
            Code = code,
            Language = language,
            Version = 1,
            SubjectTemplate = subject,
            BodyTemplate = body,
            IsApproved = true,
            ApprovedAtUtc = DateTime.UtcNow
        };
}
