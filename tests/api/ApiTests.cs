using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Acme.Api.Domain;
using Acme.Api.Infrastructure;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Acme.ApiTests;

public sealed class ApiFactory : WebApplicationFactory<Program>
{
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        var databaseName = $"AcmeTests_{Guid.NewGuid():N}";
        var connection = $"Server=(localdb)\\MSSQLLocalDB;Database={databaseName};Trusted_Connection=True;TrustServerCertificate=True";
        builder.UseEnvironment("Testing");
        // Tests read across tenants through normal scopes; the RLS test clears
        // the session context explicitly to verify the policy.
        builder.UseSetting("RLS:BypassAll", "true");
        builder.ConfigureServices(services =>
        {
            services.RemoveAll<DbContextOptions<AppDbContext>>();
            services.RemoveAll<DbContextOptions>();
            services.RemoveAll<IDbContextOptionsConfiguration<AppDbContext>>();
            services.RemoveAll<AppDbContext>();
            services.AddScoped<TenantSessionInterceptor>();
            services.AddDbContext<AppDbContext>((provider, options) =>
                options
                    .UseSqlServer(connection)
                    .AddInterceptors(provider.GetRequiredService<TenantSessionInterceptor>()));
        });
    }
}

public sealed class ApiTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    [Fact]
    public async Task Seed_WhenFactoryCreated_HasUsers()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var count = await db.Users.IgnoreQueryFilters().CountAsync();
        var tenantCount = await db.Tenants.IgnoreQueryFilters().CountAsync();
        Assert.True(tenantCount > 0, $"tenant count={tenantCount}");
        Assert.True(count > 0, $"user count={count}");
    }

    [Fact]
    public async Task Health_WhenLive_ReturnsOk()
    {
        var client = factory.CreateClient();
        var response = await client.GetAsync("/health/live");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Auth_WhenValidCredentials_ReturnsTokens()
    {
        var client = factory.CreateClient();
        var response = await client.PostAsJsonAsync("/api/v1/auth/login", new
        {
            tenantCode = "ACME",
            email = "company@acme.example",
            password = "Company@12345"
        });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<LoginResponse>();
        Assert.False(string.IsNullOrWhiteSpace(body?.AccessToken));
        Assert.False(string.IsNullOrWhiteSpace(body?.RefreshToken));
    }

    [Fact]
    public async Task Auth_WhenTokenMissing_Returns401()
    {
        var client = factory.CreateClient();
        var response = await client.GetAsync("/api/v1/users");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Auth_WhenRoleNotPermitted_Returns403()
    {
        var client = factory.CreateClient();
        var token = await Login(client, "driver@acme.example", "Driver@12345");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        var response = await client.GetAsync("/api/v1/users");
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task VehicleRead_WhenOtherTenant_ReturnsNotFound()
    {
        var client = factory.CreateClient();
        var token = await Login(client, "fleet@acme.example", "Fleet@12345");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        Guid otherVehicleId;
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var north = await db.Tenants.IgnoreQueryFilters().FirstAsync(t => t.Code == "NORTH");
            otherVehicleId = await db.Vehicles.IgnoreQueryFilters()
                .Where(v => v.TenantId == north.Id)
                .Select(v => v.Id)
                .FirstAsync();
        }

        var response = await client.GetAsync($"/api/v1/vehicles/{otherVehicleId}");
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Tenants_WhenPlatformAdminCreatesCompany_Succeeds()
    {
        var client = factory.CreateClient();
        var token = await Login(client, "admin@acme.example", "Admin@12345");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var code = $"T{Guid.NewGuid():N}"[..10].ToUpperInvariant();
        var response = await client.PostAsJsonAsync("/api/v1/tenants", new { code, name = "Test Company" });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        var duplicate = await client.PostAsJsonAsync("/api/v1/tenants", new { code, name = "Test Company" });
        Assert.Equal(HttpStatusCode.Conflict, duplicate.StatusCode);
    }

    [Fact]
    public async Task Auth_WhenRefreshRotatesRefreshToken()
    {
        var client = factory.CreateClient();
        var login = await client.PostAsJsonAsync("/api/v1/auth/login", new
        {
            tenantCode = "ACME",
            email = "company@acme.example",
            password = "Company@12345"
        });
        var tokens = await login.Content.ReadFromJsonAsync<LoginResponse>();

        var refresh = await client.PostAsJsonAsync("/api/v1/auth/refresh", new
        {
            refreshToken = tokens!.RefreshToken
        });
        Assert.Equal(HttpStatusCode.OK, refresh.StatusCode);
        var body = await refresh.Content.ReadFromJsonAsync<LoginResponse>();
        Assert.NotEqual(tokens.RefreshToken, body!.RefreshToken);
    }

    [Fact]
    public async Task Auth_WhenLogoutRevokesRefreshToken()
    {
        var client = factory.CreateClient();
        var login = await client.PostAsJsonAsync("/api/v1/auth/login", new
        {
            tenantCode = "ACME",
            email = "company@acme.example",
            password = "Company@12345"
        });
        var tokens = await login.Content.ReadFromJsonAsync<LoginResponse>();

        var logout = await client.PostAsJsonAsync("/api/v1/auth/logout", new
        {
            refreshToken = tokens!.RefreshToken
        });
        Assert.Equal(HttpStatusCode.NoContent, logout.StatusCode);

        var refresh = await client.PostAsJsonAsync("/api/v1/auth/refresh", new
        {
            refreshToken = tokens.RefreshToken
        });
        Assert.Equal(HttpStatusCode.Unauthorized, refresh.StatusCode);
    }

    private static async Task<string> Login(HttpClient client, string email, string password)
    {
        var response = await client.PostAsJsonAsync("/api/v1/auth/login", new
        {
            tenantCode = "ACME",
            email,
            password
        });
        response.EnsureSuccessStatusCode();
        var body = await response.Content.ReadFromJsonAsync<LoginResponse>();
        return body!.AccessToken;
    }

    private sealed record LoginResponse(string AccessToken, string RefreshToken, int ExpiresIn);
}
