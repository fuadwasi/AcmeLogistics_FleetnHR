using System.Security.Claims;
using Acme.Api.Application;
using Acme.Api.Domain;
using Acme.Api.Infrastructure;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Acme.Api.Api;

public static class IdentityEndpoints
{
    public static void Map(WebApplication app)
    {
        var api = app.MapGroup("/api/v1");

        api.MapPost("/auth/login", Login).AllowAnonymous();
        api.MapPost("/auth/refresh", Refresh).AllowAnonymous();
        api.MapPost("/auth/logout", Logout).AllowAnonymous();

        api.MapGet("/tenants", ListTenants).RequireAuthorization("PlatformAdmin");
        api.MapPost("/tenants", CreateTenant).RequireAuthorization("PlatformAdmin");

        api.MapGet("/users", ListUsers).RequireAuthorization("CompanyAdmin");
        api.MapPost("/users", CreateUser).RequireAuthorization("CompanyAdmin");
        api.MapGet("/users/{id:guid}", GetUser).RequireAuthorization("CompanyAdmin");
        api.MapPut("/users/{id:guid}", UpdateUser).RequireAuthorization("CompanyAdmin");
        api.MapDelete("/users/{id:guid}", DeactivateUser).RequireAuthorization("CompanyAdmin");
    }

    private static async Task<IResult> Login(
        LoginRequest request,
        AppDbContext db,
        TokenService tokens,
        PasswordHasher<User> hasher,
        CancellationToken ct)
    {
        var tenant = await db.Tenants.IgnoreQueryFilters()
            .FirstOrDefaultAsync(t => t.Code == request.TenantCode, ct);
        if (tenant is null)
        {
            return ApiProblems.Problem("UNAUTHENTICATED", 401, "Email or password is incorrect.");
        }

        var user = await db.Users.IgnoreQueryFilters()
            .FirstOrDefaultAsync(u => u.TenantId == tenant.Id && u.Email == request.Email, ct);
        if (user is null || !user.IsActive)
        {
            return ApiProblems.Problem("UNAUTHENTICATED", 401, "Email or password is incorrect.");
        }

        if (user.LockoutEndUtc is not null && user.LockoutEndUtc > DateTime.UtcNow)
        {
            return ApiProblems.Problem("ACCOUNT_LOCKED", 423, "The account is locked. Try again later.");
        }

        var result = hasher.VerifyHashedPassword(user, user.PasswordHash, request.Password);
        if (result == PasswordVerificationResult.Failed)
        {
            user.FailedLoginCount++;
            if (user.FailedLoginCount >= 5)
            {
                user.LockoutEndUtc = DateTime.UtcNow.AddMinutes(15);
            }

            await db.SaveChangesAsync(ct);
            return ApiProblems.Problem("UNAUTHENTICATED", 401, "Email or password is incorrect.");
        }

        user.FailedLoginCount = 0;
        user.LockoutEndUtc = null;
        var (refreshRaw, refreshHash) = tokens.CreateRefreshToken();
        db.RefreshTokens.Add(new RefreshToken
        {
            TenantId = tenant.Id,
            UserId = user.Id,
            TokenHash = refreshHash,
            ExpiresAtUtc = DateTime.UtcNow.AddDays(7)
        });
        await db.SaveChangesAsync(ct);

        return Results.Ok(new
        {
            accessToken = tokens.CreateAccessToken(user, tenant),
            refreshToken = refreshRaw,
            expiresIn = 900,
            user = UserDto(user)
        });
    }

    private static async Task<IResult> Refresh(
        RefreshRequest request,
        AppDbContext db,
        TokenService tokens,
        CancellationToken ct)
    {
        var hash = TokenService.Hash(request.RefreshToken);
        var stored = await db.RefreshTokens.IgnoreQueryFilters()
            .FirstOrDefaultAsync(t => t.TokenHash == hash, ct);
        if (stored is null || stored.RevokedAtUtc is not null || stored.ExpiresAtUtc <= DateTime.UtcNow)
        {
            return ApiProblems.Problem("UNAUTHENTICATED", 401, "The refresh token is not valid.");
        }

        var user = await db.Users.IgnoreQueryFilters()
            .FirstOrDefaultAsync(u => u.Id == stored.UserId, ct);
        var tenant = user is null
            ? null
            : await db.Tenants.IgnoreQueryFilters().FirstOrDefaultAsync(t => t.Id == user.TenantId, ct);
        if (user is null || tenant is null || !user.IsActive)
        {
            return ApiProblems.Problem("UNAUTHENTICATED", 401, "The refresh token is not valid.");
        }

        stored.RevokedAtUtc = DateTime.UtcNow;
        var (raw, nextHash) = tokens.CreateRefreshToken();
        db.RefreshTokens.Add(new RefreshToken
        {
            TenantId = tenant.Id,
            UserId = user.Id,
            TokenHash = nextHash,
            ExpiresAtUtc = DateTime.UtcNow.AddDays(7)
        });
        await db.SaveChangesAsync(ct);

        return Results.Ok(new
        {
            accessToken = tokens.CreateAccessToken(user, tenant),
            refreshToken = raw,
            expiresIn = 900
        });
    }

    private static async Task<IResult> Logout(
        RefreshRequest request,
        AppDbContext db,
        CancellationToken ct)
    {
        var hash = TokenService.Hash(request.RefreshToken);
        var stored = await db.RefreshTokens.IgnoreQueryFilters()
            .FirstOrDefaultAsync(t => t.TokenHash == hash, ct);
        if (stored is not null && stored.RevokedAtUtc is null)
        {
            stored.RevokedAtUtc = DateTime.UtcNow;
            await db.SaveChangesAsync(ct);
        }

        return Results.NoContent();
    }

    private static async Task<IResult> ListTenants(AppDbContext db, CancellationToken ct)
    {
        var items = await db.Tenants.IgnoreQueryFilters()
            .OrderBy(t => t.Code)
            .Select(t => new { t.Id, t.Code, t.Name, t.DefaultLanguage })
            .ToListAsync(ct);
        return Results.Ok(items);
    }

    private static async Task<IResult> CreateTenant(
        TenantRequest request,
        AppDbContext db,
        ITenantContext tenant,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Code) || string.IsNullOrWhiteSpace(request.Name))
        {
            return ApiProblems.Validation(
            [
                new("code", "Code is required."),
                new("name", "Name is required.")
            ]);
        }

        if (await db.Tenants.IgnoreQueryFilters().AnyAsync(t => t.Code == request.Code, ct))
        {
            return ApiProblems.Conflict("DUPLICATE_TENANT_CODE", "A company with this code already exists.");
        }

        var language = string.IsNullOrWhiteSpace(request.DefaultLanguage) ? "en" : request.DefaultLanguage.Trim();
        if (language is not ("en" or "bn"))
        {
            return ApiProblems.Validation([new("defaultLanguage", "Use en or bn.")]);
        }

        var created = new Tenant
        {
            Code = request.Code.Trim().ToUpperInvariant(),
            Name = request.Name.Trim(),
            DefaultLanguage = language
        };
        db.Tenants.Add(created);
        await db.SaveChangesAsync(ct);
        await ApiHelpers.AuditAsync(db, tenant, "Tenant", created.Id, "create", null, new { created.Code, created.Name }, ct);
        return Results.Created($"/api/v1/tenants/{created.Id}",
            new { created.Id, created.Code, created.Name, created.DefaultLanguage });
    }

    private static async Task<IResult> ListUsers(
        AppDbContext db,
        ITenantContext tenant,
        string? q,
        int? page,
        int? pageSize,
        CancellationToken ct)
    {
        var (p, s) = ApiHelpers.Page(page, pageSize);
        var query = db.Users.AsNoTracking();
        if (!tenant.IsPlatformAdmin)
        {
            query = query.Where(u => u.Role != Roles.PlatformAdmin);
        }

        if (!string.IsNullOrWhiteSpace(q))
        {
            query = query.Where(u =>
                u.Name.Contains(q) || u.Email.Contains(q) || (u.EmployeeId != null && u.EmployeeId.Contains(q)));
        }

        var total = await query.CountAsync(ct);
        var items = await query.OrderBy(u => u.Name)
            .Skip((p - 1) * s).Take(s)
            .Select(u => new { u.Id, u.Name, u.Email, u.Role, u.EmployeeId, u.IsActive, u.CreatedAtUtc })
            .ToListAsync(ct);
        return ApiHelpers.Page(items, p, s, total);
    }

    private static async Task<IResult> CreateUser(
        UserCreateRequest request,
        AppDbContext db,
        ITenantContext tenant,
        PasswordHasher<User> hasher,
        CancellationToken ct)
    {
        var errors = new List<ValidationError>();
        if (string.IsNullOrWhiteSpace(request.Email)) errors.Add(new("email", "Email is required."));
        if (string.IsNullOrWhiteSpace(request.Name)) errors.Add(new("name", "Name is required."));
        if (string.IsNullOrWhiteSpace(request.Password) || request.Password.Length < 8)
            errors.Add(new("password", "Password must be at least 8 characters."));
        if (!Roles.All.Contains(request.Role)) errors.Add(new("role", "Use a known role."));
        if (errors.Count > 0) return ApiProblems.Validation(errors);

        var employeeId = string.IsNullOrWhiteSpace(request.EmployeeId) ? null : request.EmployeeId.Trim();
        if (employeeId is not null && await db.Users.AnyAsync(u => u.EmployeeId == employeeId, ct))
        {
            return ApiProblems.Conflict("DUPLICATE_EMPLOYEE_ID", "A user with this employee ID already exists in the company.");
        }

        if (!CanAssignRole(tenant, request.Role))
        {
            return ApiProblems.Forbidden(
                "ROLE_NOT_GRANTABLE",
                "Only a platform administrator can grant the platform administrator role.");
        }

        if (await db.Users.AnyAsync(u => u.Email == request.Email, ct))
        {
            return ApiProblems.Conflict("DUPLICATE_EMAIL", "A user with this email already exists in the company.");
        }

        var user = new User
        {
            TenantId = tenant.TenantId,
            Email = request.Email.Trim(),
            Role = request.Role,
            Name = request.Name.Trim(),
            EmployeeId = employeeId,
            IsActive = true
        };
        user.PasswordHash = hasher.HashPassword(user, request.Password);
        db.Users.Add(user);
        await db.SaveChangesAsync(ct);
        await ApiHelpers.AuditAsync(db, tenant, "User", user.Id, "create", null,
            new { user.Email, user.Role, user.Name, user.EmployeeId }, ct);
        return Results.Created($"/api/v1/users/{user.Id}", UserDto(user));
    }

    private static async Task<IResult> GetUser(
        Guid id, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == id, ct);
        if (user is null || !CanManageTarget(tenant, user)) return ApiProblems.NotFound();
        return Results.Ok(UserDto(user));
    }

    private static async Task<IResult> UpdateUser(
        Guid id,
        UserUpdateRequest request,
        AppDbContext db,
        ITenantContext tenant,
        CancellationToken ct)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == id, ct);
        if (user is null || !CanManageTarget(tenant, user)) return ApiProblems.NotFound();

        if (request.Role is not null && !Roles.All.Contains(request.Role))
        {
            return ApiProblems.Validation([new("role", "Use a known role.")]);
        }

        if (request.Role is not null && !CanAssignRole(tenant, request.Role))
        {
            return ApiProblems.Forbidden(
                "ROLE_NOT_GRANTABLE",
                "Only a platform administrator can grant the platform administrator role.");
        }

        var deactivating = request.IsActive == false && user.IsActive;
        var demoting = request.Role is not null && user.Role == Roles.CompanyAdmin && request.Role != Roles.CompanyAdmin;
        if (deactivating && user.Id == tenant.UserId)
        {
            return ApiProblems.Conflict("SELF_DEACTIVATION_FORBIDDEN", "You cannot deactivate your own account.");
        }

        if ((deactivating || demoting) && user.Role == Roles.CompanyAdmin)
        {
            var otherAdmins = await db.Users.CountAsync(
                u => u.Id != user.Id && u.Role == Roles.CompanyAdmin && u.IsActive, ct);
            if (otherAdmins == 0)
            {
                return ApiProblems.Conflict("LAST_COMPANY_ADMIN", "The company must keep at least one active company administrator.");
            }
        }

        var nextEmployeeId = request.EmployeeId is null
            ? user.EmployeeId
            : (string.IsNullOrWhiteSpace(request.EmployeeId) ? null : request.EmployeeId.Trim());
        if (nextEmployeeId != user.EmployeeId && nextEmployeeId is not null &&
            await db.Users.AnyAsync(u => u.Id != user.Id && u.EmployeeId == nextEmployeeId, ct))
        {
            return ApiProblems.Conflict("DUPLICATE_EMPLOYEE_ID", "A user with this employee ID already exists in the company.");
        }

        var before = new { user.Name, user.Role, user.EmployeeId, user.IsActive };
        if (!string.IsNullOrWhiteSpace(request.Name)) user.Name = request.Name.Trim();
        if (request.Role is not null) user.Role = request.Role;
        if (request.EmployeeId is not null) user.EmployeeId = nextEmployeeId;
        if (request.IsActive is not null) user.IsActive = request.IsActive.Value;
        await db.SaveChangesAsync(ct);
        await ApiHelpers.AuditAsync(db, tenant, "User", user.Id, "update", before,
            new { user.Name, user.Role, user.EmployeeId, user.IsActive }, ct);
        return Results.Ok(UserDto(user));
    }

    private static async Task<IResult> DeactivateUser(
        Guid id,
        AppDbContext db,
        ITenantContext tenant,
        CancellationToken ct)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == id, ct);
        if (user is null || !CanManageTarget(tenant, user)) return ApiProblems.NotFound();
        if (user.Id == tenant.UserId)
        {
            return ApiProblems.Conflict("SELF_DEACTIVATION_FORBIDDEN", "You cannot deactivate your own account.");
        }

        if (user.Role == Roles.CompanyAdmin)
        {
            var otherAdmins = await db.Users.CountAsync(
                u => u.Id != user.Id && u.Role == Roles.CompanyAdmin && u.IsActive, ct);
            if (otherAdmins == 0)
            {
                return ApiProblems.Conflict("LAST_COMPANY_ADMIN", "The company must keep at least one active company administrator.");
            }
        }

        user.IsActive = false;
        await db.SaveChangesAsync(ct);
        await ApiHelpers.AuditAsync(db, tenant, "User", user.Id, "deactivate", new { user.IsActive }, new { IsActive = false }, ct);
        return Results.NoContent();
    }

    private static object UserDto(User user) => new
    {
        user.Id,
        user.Name,
        user.Email,
        user.Role,
        user.EmployeeId,
        user.IsActive,
        user.CreatedAtUtc
    };

    private static bool CanAssignRole(ITenantContext tenant, string role) =>
        role != Roles.PlatformAdmin || tenant.IsPlatformAdmin;

    private static bool CanManageTarget(ITenantContext tenant, User target) =>
        target.Role != Roles.PlatformAdmin || tenant.IsPlatformAdmin;
}
