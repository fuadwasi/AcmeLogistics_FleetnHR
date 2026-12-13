using System.Text;
using Acme.Api.Api;
using Acme.Api.Domain;
using Acme.Api.Infrastructure;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);

var connection = builder.Configuration.GetConnectionString("Default")
    ?? "Server=localhost,1433;Database=AcmeLogistics;User Id=sa;Password=ChangeMe_StrongPassword_123!;TrustServerCertificate=True;Encrypt=False";

builder.Services.AddScoped<TenantSessionInterceptor>();
builder.Services.AddDbContext<AppDbContext>((services, options) =>
    options
        .UseSqlServer(connection, sql =>
            sql.MigrationsAssembly(typeof(AppDbContext).Assembly.FullName))
        .AddInterceptors(services.GetRequiredService<TenantSessionInterceptor>()));

builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ITenantContext, HttpTenantContext>();
builder.Services.AddScoped<TokenService>();
builder.Services.AddScoped<PasswordHasher<User>>();
builder.Services.AddScoped<IEmailSender, SmtpEmailSender>();
if (!builder.Environment.IsEnvironment("Testing"))
{
    builder.Services.AddHostedService<OutboxBackgroundService>();
    builder.Services.AddHostedService<RuleEvaluationWorker>();
}
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddOpenApi();

var signingKey = builder.Configuration["JWT:SigningKey"]
    ?? "ChangeMe_UseA32ByteMinimumKey_123456";
var issuer = builder.Configuration["JWT:Issuer"] ?? "acme-logistics";
var audience = builder.Configuration["JWT:Audience"] ?? "acme-logistics-web";

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = issuer,
            ValidAudience = audience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(signingKey)),
            ClockSkew = TimeSpan.FromSeconds(30)
        };
    });

builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("PlatformAdmin", p => p.RequireRole(Roles.PlatformAdmin));
    options.AddPolicy("CompanyAdmin", p => p.RequireRole(Roles.CompanyAdmin, Roles.PlatformAdmin));
    options.AddPolicy("FleetManager", p => p.RequireRole(Roles.FleetManager, Roles.PlatformAdmin));
    options.AddPolicy("HrOfficer", p => p.RequireRole(Roles.HrOfficer, Roles.PlatformAdmin));
    options.AddPolicy("Driver", p => p.RequireRole(Roles.Driver));
    options.AddPolicy("Staff", p => p.RequireRole(
        Roles.PlatformAdmin, Roles.CompanyAdmin, Roles.FleetManager, Roles.HrOfficer));
});

builder.Services.AddCors(options =>
{
    options.AddPolicy("console", policy =>
        policy.WithOrigins("http://localhost:4200", "http://localhost:5080")
            .AllowAnyHeader()
            .AllowAnyMethod());
});

var app = builder.Build();

app.MapOpenApi();
app.MapGet("/swagger", () => Results.Redirect("/openapi/v1.json"));

app.Use(async (context, next) =>
{
    var correlation = context.Request.Headers["X-Correlation-Id"].FirstOrDefault()
        ?? Guid.NewGuid().ToString();
    context.Items["correlationId"] = correlation;
    context.Response.Headers["X-Correlation-Id"] = correlation;
    await next();
});

app.UseExceptionHandler(errorApp =>
{
    errorApp.Run(async context =>
    {
        var correlation = context.Items["correlationId"] as string;
        var problem = Results.Problem(
            statusCode: StatusCodes.Status500InternalServerError,
            title: "INTERNAL_ERROR",
            detail: "An unexpected error occurred.",
            extensions: new Dictionary<string, object?> { ["code"] = "INTERNAL_ERROR", ["correlationId"] = correlation });
        await problem.ExecuteAsync(context);
    });
});

app.UseCors("console");
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/health/live", () => Results.Ok(new { status = "live", atUtc = DateTime.UtcNow }));
app.MapGet("/health/ready", async (AppDbContext db) =>
{
    var ok = await db.Database.CanConnectAsync();
    return ok
        ? Results.Ok(new { status = "ready", atUtc = DateTime.UtcNow })
        : Results.Problem(statusCode: 503, title: "NOT_READY");
});

app.MapApiEndpoints();

using (var scope = app.Services.CreateScope())
using (TenantBypass.Enable())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    if (db.Database.IsRelational())
    {
        await db.Database.MigrateAsync();
    }

    await Seed.RunAsync(db);
}

app.Run();

public partial class Program;
