using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Acme.Api.Domain;
using Acme.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Acme.ApiTests;

public sealed class DirectoryAndDocumentTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    [Fact]
    public async Task Seed_WhenCreated_AssignsEmployeeIds()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var seedEmails = new[]
        {
            "admin@acme.example",
            "company@acme.example",
            "fleet@acme.example",
            "hr@acme.example",
            "driver@acme.example"
        };
        var acmeId = await db.Tenants.IgnoreQueryFilters()
            .Where(t => t.Code == "ACME")
            .Select(t => t.Id)
            .FirstAsync();
        var users = await db.Users.IgnoreQueryFilters()
            .Where(u => u.TenantId == acmeId && seedEmails.Contains(u.Email))
            .ToListAsync();

        Assert.Equal(5, users.Count);
        Assert.All(users, user => Assert.False(string.IsNullOrWhiteSpace(user.EmployeeId)));
    }

    [Fact]
    public async Task User_WhenCreatedWithEmployeeId_ReturnsIt()
    {
        var client = await ClientFor("company@acme.example", "Company@12345");
        var employeeId = $"EMP-{Guid.NewGuid():N}"[..12];
        var email = $"employee-{Guid.NewGuid():N}@acme.example";

        var created = await client.PostAsJsonAsync("/api/v1/users", new
        {
            name = "Employee One",
            email,
            role = Roles.FleetManager,
            password = "Test@12345",
            employeeId
        });

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var body = await created.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(employeeId, body.GetProperty("employeeId").GetString());
    }

    [Fact]
    public async Task User_WhenEmployeeIdDuplicated_ReturnsConflict()
    {
        var client = await ClientFor("company@acme.example", "Company@12345");
        var employeeId = $"EMP-{Guid.NewGuid():N}"[..12];

        var first = await client.PostAsJsonAsync("/api/v1/users", new
        {
            name = "First",
            email = $"first-{Guid.NewGuid():N}@acme.example",
            role = Roles.HrOfficer,
            password = "Test@12345",
            employeeId
        });
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);

        var second = await client.PostAsJsonAsync("/api/v1/users", new
        {
            name = "Second",
            email = $"second-{Guid.NewGuid():N}@acme.example",
            role = Roles.HrOfficer,
            password = "Test@12345",
            employeeId
        });

        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
        var body = await second.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("DUPLICATE_EMPLOYEE_ID", body.GetProperty("code").GetString());
    }

    [Fact]
    public async Task User_WhenUpdated_ChangesEmployeeId()
    {
        var client = await ClientFor("company@acme.example", "Company@12345");
        var email = $"edit-{Guid.NewGuid():N}@acme.example";
        var created = await client.PostAsJsonAsync("/api/v1/users", new
        {
            name = "Editable",
            email,
            role = Roles.Driver,
            password = "Test@12345",
            employeeId = "EMP-EDIT-1"
        });
        var user = await created.Content.ReadFromJsonAsync<JsonElement>();
        var id = user.GetProperty("id").GetGuid();

        var updated = await client.PutAsJsonAsync($"/api/v1/users/{id}", new
        {
            name = "Edited Name",
            employeeId = "EMP-EDIT-2",
            isActive = true
        });

        Assert.Equal(HttpStatusCode.OK, updated.StatusCode);
        var body = await updated.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("Edited Name", body.GetProperty("name").GetString());
        Assert.Equal("EMP-EDIT-2", body.GetProperty("employeeId").GetString());
    }

    [Fact]
    public async Task Document_WithAttachment_CanBeDownloaded()
    {
        var client = await ClientFor("fleet@acme.example", "Fleet@12345");
        var drivers = await client.GetFromJsonAsync<JsonElement>("/api/v1/drivers?pageSize=1");
        var driverId = drivers.GetProperty("items")[0].GetProperty("id").GetGuid();
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var content = Encoding.UTF8.GetBytes("%PDF-1.4 test attachment");

        using var form = new MultipartFormDataContent
        {
            { new StringContent("licence"), "documentType" },
            { new StringContent(driverId.ToString()), "driverId" },
            { new StringContent($"LIC-{Guid.NewGuid():N}"[..16]), "number" },
            { new StringContent(today.AddYears(-1).ToString("yyyy-MM-dd")), "issueDate" },
            { new StringContent(today.AddYears(1).ToString("yyyy-MM-dd")), "expiryDate" }
        };
        var file = new ByteArrayContent(content);
        file.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
        form.Add(file, "file", "licence-scan.pdf");

        var upload = await client.PostAsync("/api/v1/documents/upload", form);
        Assert.Equal(HttpStatusCode.Created, upload.StatusCode);
        var document = await upload.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(document.GetProperty("hasFile").GetBoolean());
        Assert.Equal("licence-scan.pdf", document.GetProperty("fileName").GetString());

        var id = document.GetProperty("id").GetGuid();
        var download = await client.GetAsync($"/api/v1/documents/{id}/file");
        Assert.Equal(HttpStatusCode.OK, download.StatusCode);
        Assert.Equal("application/pdf", download.Content.Headers.ContentType?.MediaType);
        Assert.Equal(content, await download.Content.ReadAsByteArrayAsync());
    }

    [Fact]
    public async Task Document_WhenAttachmentTypeUnsupported_Returns422()
    {
        var client = await ClientFor("fleet@acme.example", "Fleet@12345");
        var drivers = await client.GetFromJsonAsync<JsonElement>("/api/v1/drivers?pageSize=1");
        var driverId = drivers.GetProperty("items")[0].GetProperty("id").GetGuid();
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        using var form = new MultipartFormDataContent
        {
            { new StringContent("licence"), "documentType" },
            { new StringContent(driverId.ToString()), "driverId" },
            { new StringContent("LIC-BAD-TYPE"), "number" },
            { new StringContent(today.AddYears(-1).ToString("yyyy-MM-dd")), "issueDate" },
            { new StringContent(today.AddYears(1).ToString("yyyy-MM-dd")), "expiryDate" }
        };
        var file = new ByteArrayContent([1, 2, 3]);
        file.Headers.ContentType = new MediaTypeHeaderValue("application/zip");
        form.Add(file, "file", "archive.zip");

        var upload = await client.PostAsync("/api/v1/documents/upload", form);

        Assert.Equal(HttpStatusCode.UnprocessableEntity, upload.StatusCode);
        var body = await upload.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(body.GetProperty("errors").TryGetProperty("file", out _));
    }

    [Fact]
    public async Task PlatformAdmin_WhenCreatingCompany_Succeeds()
    {
        var client = await ClientFor("admin@acme.example", "Admin@12345");
        var code = $"T{Guid.NewGuid():N}"[..8].ToUpperInvariant();

        var created = await client.PostAsJsonAsync("/api/v1/tenants", new
        {
            code,
            name = "Test Company",
            defaultLanguage = "bn"
        });

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var body = await created.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(code, body.GetProperty("code").GetString());
        Assert.Equal("bn", body.GetProperty("defaultLanguage").GetString());

        var list = await client.GetFromJsonAsync<JsonElement>("/api/v1/tenants");
        Assert.Contains(list.EnumerateArray(), tenant => tenant.GetProperty("code").GetString() == code);
    }

    [Fact]
    public async Task CompanyAdmin_WhenCreatingCompany_IsRefused()
    {
        var client = await ClientFor("company@acme.example", "Company@12345");
        var response = await client.PostAsJsonAsync("/api/v1/tenants", new
        {
            code = "NOPE",
            name = "Not Allowed"
        });

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Driver_WhenUpdated_ChangesDetails()
    {
        var client = await ClientFor("fleet@acme.example", "Fleet@12345");
        var list = await client.GetFromJsonAsync<JsonElement>("/api/v1/drivers?pageSize=1");
        var driver = list.GetProperty("items")[0];
        var id = driver.GetProperty("id").GetGuid();

        var response = await client.PutAsJsonAsync($"/api/v1/drivers/{id}", new
        {
            code = driver.GetProperty("code").GetString(),
            nameEn = "Updated Driver",
            nameBn = driver.GetProperty("nameBn").GetString(),
            phone = "+8801700000099",
            email = driver.GetProperty("email").GetString(),
            licenceNumber = driver.GetProperty("licenceNumber").GetString(),
            preferredLanguage = "en",
            isActive = true
        });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("Updated Driver", body.GetProperty("nameEn").GetString());
    }

    private async Task<HttpClient> ClientFor(string email, string password)
    {
        var client = factory.CreateClient();
        var response = await client.PostAsJsonAsync("/api/v1/auth/login", new
        {
            tenantCode = "ACME",
            email,
            password
        });
        response.EnsureSuccessStatusCode();
        var body = await response.Content.ReadFromJsonAsync<LoginResponse>();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", body!.AccessToken);
        return client;
    }

    private sealed record LoginResponse(string AccessToken, string RefreshToken, int ExpiresIn);
}
