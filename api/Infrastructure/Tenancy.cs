using System.Security.Claims;
using Acme.Api.Domain;

namespace Acme.Api.Infrastructure;

public interface ITenantContext
{
    Guid TenantId { get; }
    Guid? UserId { get; }
    string Role { get; }
    bool IsPlatformAdmin { get; }
    string? CorrelationId { get; }
}

public sealed class HttpTenantContext(IHttpContextAccessor accessor) : ITenantContext
{
    private readonly IHttpContextAccessor _accessor = accessor;

    public Guid TenantId
    {
        get
        {
            var principal = _accessor.HttpContext?.User;
            var role = Role;
            if (role == Roles.PlatformAdmin &&
                Guid.TryParse(_accessor.HttpContext?.Request.Headers["X-Tenant-Id"], out var switched))
            {
                return switched;
            }

            return Guid.TryParse(principal?.FindFirstValue("tenant_id"), out var tenantId)
                ? tenantId
                : Guid.Empty;
        }
    }

    public Guid? UserId =>
        Guid.TryParse(_accessor.HttpContext?.User.FindFirstValue(ClaimTypes.NameIdentifier), out var id)
            ? id
            : null;

    public string Role =>
        _accessor.HttpContext?.User.FindFirstValue(ClaimTypes.Role) ?? string.Empty;

    public bool IsPlatformAdmin => Role == Roles.PlatformAdmin;

    public string? CorrelationId =>
        _accessor.HttpContext?.Items["correlationId"] as string;
}

public sealed class DesignTenantContext : ITenantContext
{
    public Guid TenantId => Guid.Empty;
    public Guid? UserId => null;
    public string Role => string.Empty;
    public bool IsPlatformAdmin => false;
    public string? CorrelationId => null;
}
