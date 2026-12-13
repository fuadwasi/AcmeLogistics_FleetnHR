using System.Globalization;
using System.Text.Json;
using Acme.Api.Application;
using Acme.Api.Domain;
using Acme.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace Acme.Api.Api;

public static class FleetEndpoints
{
    public static void Map(WebApplication app)
    {
        var api = app.MapGroup("/api/v1");

        api.MapGet("/vehicles", ListVehicles).RequireAuthorization("FleetManager");
        api.MapPost("/vehicles", CreateVehicle).RequireAuthorization("FleetManager");
        api.MapGet("/vehicles/{id:guid}", GetVehicle).RequireAuthorization("FleetManager");
        api.MapPut("/vehicles/{id:guid}", UpdateVehicle).RequireAuthorization("FleetManager");

        api.MapGet("/drivers", ListDrivers).RequireAuthorization("Staff");
        api.MapPost("/drivers", CreateDriver).RequireAuthorization("FleetManager");
        api.MapGet("/drivers/{id:guid}", GetDriver).RequireAuthorization("Staff");
        api.MapPut("/drivers/{id:guid}", UpdateDriver).RequireAuthorization("FleetManager");

        api.MapGet("/documents", ListDocuments).RequireAuthorization("Staff");
        api.MapPost("/documents", CreateDocument).RequireAuthorization("FleetManager");
        api.MapPost("/documents/upload", UploadDocument).RequireAuthorization("FleetManager").DisableAntiforgery();
        api.MapGet("/documents/{id:guid}", GetDocument).RequireAuthorization("Staff");
        api.MapGet("/documents/{id:guid}/file", DownloadDocument).RequireAuthorization("Staff");

        api.MapGet("/eligibility", Eligibility).RequireAuthorization("Staff");

        api.MapGet("/assignments", ListAssignments).RequireAuthorization("FleetManager");
        api.MapPost("/assignments", CreateAssignment).RequireAuthorization("FleetManager");
        api.MapDelete("/assignments/{id:guid}", CancelAssignment).RequireAuthorization("FleetManager");
        api.MapGet("/trips", ListTrips).RequireAuthorization("Staff");
        api.MapPost("/trips", CreateTrip).RequireAuthorization("FleetManager");
        api.MapGet("/trips/{id:guid}", GetTrip).RequireAuthorization("Staff");
        api.MapGet("/dispatch/options", AssignmentOptions).RequireAuthorization("FleetManager");
    }

    private static async Task<IResult> ListVehicles(
        AppDbContext db, string? q, int? page, int? pageSize, CancellationToken ct)
    {
        var (p, s) = ApiHelpers.Page(page, pageSize);
        var query = db.Vehicles.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(q))
        {
            query = query.Where(v => v.Registration.Contains(q) || v.Make.Contains(q) || v.Model.Contains(q));
        }

        var total = await query.CountAsync(ct);
        var items = await query.OrderBy(v => v.Registration)
            .Skip((p - 1) * s).Take(s)
            .Select(v => new { v.Id, v.Registration, v.Make, v.Model, v.Year, v.IsActive })
            .ToListAsync(ct);
        return ApiHelpers.Page(items, p, s, total);
    }

    private static async Task<IResult> CreateVehicle(
        VehicleRequest request, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var errors = VehicleErrors(request);
        if (errors.Count > 0) return ApiProblems.Validation(errors);

        if (await db.Vehicles.AnyAsync(v => v.Registration == request.Registration, ct))
        {
            return ApiProblems.Conflict("DUPLICATE_REGISTRATION", "A vehicle with this registration already exists.");
        }

        var vehicle = new Vehicle
        {
            TenantId = tenant.TenantId,
            Registration = request.Registration.Trim(),
            Make = request.Make,
            Model = request.Model,
            Year = request.Year,
            IsActive = request.IsActive ?? true
        };
        db.Vehicles.Add(vehicle);
        await db.SaveChangesAsync(ct);
        await ApiHelpers.AuditAsync(db, tenant, "Vehicle", vehicle.Id, "create", null,
            new { vehicle.Registration, vehicle.Make, vehicle.Model, vehicle.Year }, ct);
        return Results.Created($"/api/v1/vehicles/{vehicle.Id}", VehicleDto(vehicle));
    }

    private static async Task<IResult> GetVehicle(Guid id, AppDbContext db, CancellationToken ct)
    {
        var vehicle = await db.Vehicles.AsNoTracking().FirstOrDefaultAsync(v => v.Id == id, ct);
        return vehicle is null ? ApiProblems.NotFound() : Results.Ok(VehicleDto(vehicle));
    }

    private static async Task<IResult> UpdateVehicle(
        Guid id, VehicleRequest request, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var vehicle = await db.Vehicles.FirstOrDefaultAsync(v => v.Id == id, ct);
        if (vehicle is null) return ApiProblems.NotFound();

        var errors = VehicleErrors(request);
        if (errors.Count > 0) return ApiProblems.Validation(errors);

        if (await db.Vehicles.AnyAsync(v => v.Id != id && v.Registration == request.Registration, ct))
        {
            return ApiProblems.Conflict("DUPLICATE_REGISTRATION", "A vehicle with this registration already exists.");
        }

        var before = new { vehicle.Registration, vehicle.Make, vehicle.Model, vehicle.Year, vehicle.IsActive };
        vehicle.Registration = request.Registration.Trim();
        vehicle.Make = request.Make;
        vehicle.Model = request.Model;
        vehicle.Year = request.Year;
        vehicle.IsActive = request.IsActive ?? vehicle.IsActive;
        await db.SaveChangesAsync(ct);
        await ApiHelpers.AuditAsync(db, tenant, "Vehicle", vehicle.Id, "update", before, VehicleDto(vehicle), ct);
        return Results.Ok(VehicleDto(vehicle));
    }

    private static async Task<IResult> ListDrivers(
        AppDbContext db, string? q, int? page, int? pageSize, CancellationToken ct)
    {
        var (p, s) = ApiHelpers.Page(page, pageSize);
        var query = db.Drivers.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(q))
        {
            query = query.Where(d =>
                d.NameEn.Contains(q) || d.NameBn.Contains(q) ||
                d.Code.Contains(q) || d.LicenceNumber.Contains(q));
        }

        var total = await query.CountAsync(ct);
        var rows = await query.OrderBy(d => d.NameEn)
            .Skip((p - 1) * s).Take(s)
            .ToListAsync(ct);
        var items = rows.Select(d => DriverDto(d, null)).ToList();
        return ApiHelpers.Page(items, p, s, total);
    }

    private static async Task<IResult> CreateDriver(
        DriverRequest request, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var errors = new List<ValidationError>();
        if (string.IsNullOrWhiteSpace(request.Code)) errors.Add(new("code", "Code is required."));
        if (string.IsNullOrWhiteSpace(request.NameEn)) errors.Add(new("nameEn", "English name is required."));
        if (string.IsNullOrWhiteSpace(request.NameBn)) errors.Add(new("nameBn", "Bangla name is required."));
        if (string.IsNullOrWhiteSpace(request.LicenceNumber))
            errors.Add(new("licenceNumber", "Licence number is required."));
        if (request.PreferredLanguage is not ("bn" or "en"))
            errors.Add(new("preferredLanguage", "Use bn or en."));
        if (errors.Count > 0) return ApiProblems.Validation(errors);

        if (await db.Drivers.AnyAsync(d => d.Code == request.Code, ct))
        {
            return ApiProblems.Conflict("DUPLICATE_DRIVER_CODE", "A driver with this code already exists.");
        }

        var driver = new Driver
        {
            TenantId = tenant.TenantId,
            Code = request.Code.Trim(),
            NameEn = request.NameEn.Trim(),
            NameBn = request.NameBn.Trim(),
            Phone = request.Phone,
            Email = request.Email,
            LicenceNumber = request.LicenceNumber,
            PreferredLanguage = request.PreferredLanguage,
            IsActive = request.IsActive ?? true
        };
        db.Drivers.Add(driver);
        await db.SaveChangesAsync(ct);
        await ApiHelpers.AuditAsync(db, tenant, "Driver", driver.Id, "create", null,
            new { driver.Code, driver.NameEn, driver.NameBn, driver.PreferredLanguage }, ct);
        return Results.Created($"/api/v1/drivers/{driver.Id}", DriverDto(driver, null));
    }

    private static async Task<IResult> GetDriver(Guid id, AppDbContext db, CancellationToken ct)
    {
        var driver = await db.Drivers.AsNoTracking().FirstOrDefaultAsync(d => d.Id == id, ct);
        if (driver is null) return ApiProblems.NotFound();
        var licence = await db.Documents.AsNoTracking()
            .Where(d => d.DriverId == driver.Id && d.DocumentType == DocumentTypes.Licence && d.IsActive)
            .OrderByDescending(d => d.CreatedAtUtc)
            .FirstOrDefaultAsync(ct);
        return Results.Ok(DriverDto(driver, licence is null ? null : ApiHelpers.DocumentStatus(licence, DateTime.UtcNow)));
    }

    private static async Task<IResult> UpdateDriver(
        Guid id, DriverRequest request, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var driver = await db.Drivers.FirstOrDefaultAsync(d => d.Id == id, ct);
        if (driver is null) return ApiProblems.NotFound();

        var errors = new List<ValidationError>();
        if (string.IsNullOrWhiteSpace(request.Code)) errors.Add(new("code", "Code is required."));
        if (string.IsNullOrWhiteSpace(request.NameEn)) errors.Add(new("nameEn", "English name is required."));
        if (string.IsNullOrWhiteSpace(request.NameBn)) errors.Add(new("nameBn", "Bangla name is required."));
        if (string.IsNullOrWhiteSpace(request.LicenceNumber))
            errors.Add(new("licenceNumber", "Licence number is required."));
        if (request.PreferredLanguage is not ("bn" or "en"))
            errors.Add(new("preferredLanguage", "Use bn or en."));
        if (errors.Count > 0) return ApiProblems.Validation(errors);

        if (await db.Drivers.AnyAsync(d => d.Id != id && d.Code == request.Code, ct))
        {
            return ApiProblems.Conflict("DUPLICATE_DRIVER_CODE", "A driver with this code already exists.");
        }

        var before = new { driver.Code, driver.NameEn, driver.NameBn, driver.PreferredLanguage, driver.IsActive };
        driver.Code = request.Code.Trim();
        driver.NameEn = request.NameEn.Trim();
        driver.NameBn = request.NameBn.Trim();
        driver.Phone = request.Phone;
        driver.Email = request.Email;
        driver.LicenceNumber = request.LicenceNumber;
        driver.PreferredLanguage = request.PreferredLanguage;
        driver.IsActive = request.IsActive ?? driver.IsActive;
        await db.SaveChangesAsync(ct);
        await ApiHelpers.AuditAsync(db, tenant, "Driver", driver.Id, "update", before, DriverDto(driver, null), ct);
        return Results.Ok(DriverDto(driver, null));
    }

    private static async Task<IResult> ListDocuments(
        AppDbContext db, Guid? driverId, Guid? vehicleId, string? type, int? page, int? pageSize, CancellationToken ct)
    {
        var (p, s) = ApiHelpers.Page(page, pageSize);
        var query = db.Documents.AsNoTracking();
        if (driverId is not null) query = query.Where(d => d.DriverId == driverId);
        if (vehicleId is not null) query = query.Where(d => d.VehicleId == vehicleId);
        if (!string.IsNullOrWhiteSpace(type)) query = query.Where(d => d.DocumentType == type);

        var total = await query.CountAsync(ct);
        var rows = await query.OrderByDescending(d => d.CreatedAtUtc)
            .Skip((p - 1) * s).Take(s).ToListAsync(ct);
        var ownerLabels = await OwnerLabels(db, rows, ct);
        var items = rows.Select(d => DocumentDto(d, DateTime.UtcNow, ownerLabels.GetValueOrDefault(d.Id))).ToList();
        return ApiHelpers.Page(items, p, s, total);
    }

    private const long MaxDocumentBytes = 5 * 1024 * 1024;
    private static readonly string[] AllowedDocumentContentTypes =
        ["application/pdf", "image/jpeg", "image/png", "image/webp"];

    private static Task<IResult> CreateDocument(
        DocumentRequest request, AppDbContext db, ITenantContext tenant, CancellationToken ct) =>
        SaveDocumentAsync(
            new DocumentDraft(
                request.DriverId,
                request.VehicleId,
                request.DocumentType,
                request.Number,
                request.IssueDate,
                request.ExpiryDate,
                null),
            db,
            tenant,
            ct);

    private static async Task<IResult> UploadDocument(
        HttpRequest request, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        if (!request.HasFormContentType)
        {
            return ApiProblems.Validation([new("file", "Send the document as a multipart form.")]);
        }

        var form = await request.ReadFormAsync(ct);
        var file = form.Files.GetFile("file");
        var errors = new List<ValidationError>();

        Guid? driverId = null;
        if (!string.IsNullOrWhiteSpace(form["driverId"]))
        {
            if (Guid.TryParse(form["driverId"], out var parsedDriver))
            {
                driverId = parsedDriver;
            }
            else
            {
                errors.Add(new("driverId", "Driver is not valid."));
            }
        }

        Guid? vehicleId = null;
        if (!string.IsNullOrWhiteSpace(form["vehicleId"]))
        {
            if (Guid.TryParse(form["vehicleId"], out var parsedVehicle))
            {
                vehicleId = parsedVehicle;
            }
            else
            {
                errors.Add(new("vehicleId", "Vehicle is not valid."));
            }
        }

        if (!DateOnly.TryParse(form["issueDate"], CultureInfo.InvariantCulture, out var issueDate))
        {
            errors.Add(new("issueDate", "Issue date is required."));
        }

        if (!DateOnly.TryParse(form["expiryDate"], CultureInfo.InvariantCulture, out var expiryDate))
        {
            errors.Add(new("expiryDate", "Expiry date is required."));
        }

        if (errors.Count > 0)
        {
            return ApiProblems.Validation(errors);
        }

        return await SaveDocumentAsync(
            new DocumentDraft(
                driverId,
                vehicleId,
                form["documentType"].ToString(),
                form["number"].ToString(),
                issueDate,
                expiryDate,
                file),
            db,
            tenant,
            ct);
    }

    private sealed record DocumentDraft(
        Guid? DriverId,
        Guid? VehicleId,
        string DocumentType,
        string Number,
        DateOnly IssueDate,
        DateOnly ExpiryDate,
        IFormFile? File);

    private static async Task<IResult> SaveDocumentAsync(
        DocumentDraft request, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var errors = new List<ValidationError>();
        if (!DocumentTypes.All.Contains(request.DocumentType))
            errors.Add(new("documentType", "Use licence, registration or insurance."));
        if (string.IsNullOrWhiteSpace(request.Number))
            errors.Add(new("number", "Document number is required."));
        if (request.DocumentType == DocumentTypes.Licence && request.DriverId is null)
            errors.Add(new("driverId", "A licence requires a driver."));
        if (request.DocumentType is DocumentTypes.Registration or DocumentTypes.Insurance && request.VehicleId is null)
            errors.Add(new("vehicleId", "Registration and insurance require a vehicle."));
        if (request.IssueDate > DhakaClock.TodayDhaka)
            errors.Add(new("issueDate", "Issue date cannot be in the future in Dhaka."));
        if (request.ExpiryDate <= request.IssueDate)
            errors.Add(new("expiryDate", "Expiry must be after the issue date."));
        if (request.File is not null)
        {
            if (request.File.Length == 0)
                errors.Add(new("file", "The attachment is empty."));
            else if (request.File.Length > MaxDocumentBytes)
                errors.Add(new("file", "Attachments must be 5 MB or smaller."));
            else if (!AllowedDocumentContentTypes.Contains(request.File.ContentType))
                errors.Add(new("file", "Use a PDF, JPEG, PNG or WebP attachment."));
        }

        if (errors.Count > 0) return ApiProblems.Validation(errors);

        if (request.DriverId is not null &&
            !await db.Drivers.AnyAsync(d => d.Id == request.DriverId, ct))
            return ApiProblems.NotFound();
        if (request.VehicleId is not null &&
            !await db.Vehicles.AnyAsync(v => v.Id == request.VehicleId, ct))
            return ApiProblems.NotFound();

        var existing = await db.Documents
            .Where(d => d.DocumentType == request.DocumentType && d.IsActive &&
                        (request.DriverId == null || d.DriverId == request.DriverId) &&
                        (request.VehicleId == null || d.VehicleId == request.VehicleId))
            .ToListAsync(ct);

        var document = new Document
        {
            TenantId = tenant.TenantId,
            DriverId = request.DriverId,
            VehicleId = request.VehicleId,
            DocumentType = request.DocumentType,
            Number = request.Number.Trim(),
            IssueDate = request.IssueDate,
            ExpiryDate = request.ExpiryDate,
            IsActive = true
        };

        if (request.File is not null)
        {
            using var buffer = new MemoryStream();
            await request.File.CopyToAsync(buffer, ct);
            document.FileData = buffer.ToArray();
            document.FileName = Path.GetFileName(request.File.FileName);
            document.ContentType = request.File.ContentType;
            document.FileSize = request.File.Length;
        }

        foreach (var old in existing)
        {
            old.IsActive = false;
            old.SupersededById = document.Id;
        }

        db.Documents.Add(document);
        await db.SaveChangesAsync(ct);
        await ApiHelpers.AuditAsync(db, tenant, "Document", document.Id, "create", null,
            new { document.DocumentType, document.Number, document.IssueDate, document.ExpiryDate, document.FileName }, ct);
        return Results.Created($"/api/v1/documents/{document.Id}",
            DocumentDto(document, DateTime.UtcNow, null));
    }

    private static async Task<IResult> DownloadDocument(Guid id, AppDbContext db, CancellationToken ct)
    {
        var document = await db.Documents.AsNoTracking().FirstOrDefaultAsync(d => d.Id == id, ct);
        if (document?.FileData is null) return ApiProblems.NotFound();
        return Results.File(
            document.FileData,
            document.ContentType ?? "application/octet-stream",
            enableRangeProcessing: true);
    }

    private static async Task<IResult> GetDocument(Guid id, AppDbContext db, CancellationToken ct)
    {
        var document = await db.Documents.AsNoTracking().FirstOrDefaultAsync(d => d.Id == id, ct);
        if (document is null) return ApiProblems.NotFound();
        var labels = await OwnerLabels(db, [document], ct);
        return Results.Ok(DocumentDto(document, DateTime.UtcNow, labels.GetValueOrDefault(document.Id)));
    }

    private static async Task<IResult> Eligibility(
        Guid driverId, Guid vehicleId, DateTime? at, AppDbContext db, CancellationToken ct)
    {
        var driver = await db.Drivers.AsNoTracking().FirstOrDefaultAsync(d => d.Id == driverId, ct);
        var vehicle = await db.Vehicles.AsNoTracking().FirstOrDefaultAsync(v => v.Id == vehicleId, ct);
        if (driver is null || vehicle is null) return ApiProblems.NotFound();

        var documents = await db.Documents.AsNoTracking()
            .Where(d => (d.DriverId == driverId || d.VehicleId == vehicleId) && d.IsActive)
            .ToListAsync(ct);
        var instant = at is null
            ? DateTime.UtcNow
            : DateTime.SpecifyKind(at.Value, DateTimeKind.Utc);
        return Results.Ok(EligibilityService.Evaluate(driver, vehicle, documents, instant));
    }

    private static async Task<IResult> ListAssignments(
        AppDbContext db, int? page, int? pageSize, CancellationToken ct)
    {
        var (p, s) = ApiHelpers.Page(page, pageSize);
        var query = db.Assignments.AsNoTracking();
        var total = await query.CountAsync(ct);
        var items = await query.OrderByDescending(a => a.CreatedAtUtc)
            .Skip((p - 1) * s).Take(s)
            .Select(a => new { a.Id, a.TripId, a.DriverId, a.VehicleId, a.Status, a.CheckedAtUtc, a.EligibilitySnapshot })
            .ToListAsync(ct);
        return ApiHelpers.Page(items, p, s, total);
    }

    private static async Task<IResult> CreateAssignment(
        AssignmentRequest request, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var trip = await db.Trips.FirstOrDefaultAsync(t => t.Id == request.TripId, ct);
        var driver = await db.Drivers.FirstOrDefaultAsync(d => d.Id == request.DriverId, ct);
        var vehicle = await db.Vehicles.FirstOrDefaultAsync(v => v.Id == request.VehicleId, ct);
        if (trip is null || driver is null || vehicle is null) return ApiProblems.NotFound();
        if (trip.Status is not (TripStatuses.Planned or TripStatuses.Assigned))
        {
            return ApiProblems.Conflict("INVALID_TRANSITION", "The trip cannot be assigned in its current state.");
        }

        var plannedStart = request.PlannedStartUtc is null
            ? trip.PlannedStartUtc
            : DateTime.SpecifyKind(request.PlannedStartUtc.Value, DateTimeKind.Utc);
        var documents = await db.Documents
            .Where(d => (d.DriverId == driver.Id || d.VehicleId == vehicle.Id) && d.IsActive)
            .ToListAsync(ct);
        var decision = EligibilityService.Evaluate(driver, vehicle, documents, plannedStart);
        if (!decision.IsEligible)
        {
            var failing = decision.Documents.FirstOrDefault(d => d.Status is "expired" or "missing" or "invalid");
            return ApiProblems.Conflict(
                "DOCUMENT_EXPIRED",
                $"The {failing?.Type ?? "document"} is not valid in Dhaka.",
                new
                {
                    document = failing,
                    checkedAtDhaka = decision.CheckedAtDhaka.ToString("yyyy-MM-dd"),
                    checkedAtUtc = decision.CheckedAtUtc
                });
        }

        var assignment = new Assignment
        {
            TenantId = tenant.TenantId,
            TripId = trip.Id,
            DriverId = driver.Id,
            VehicleId = vehicle.Id,
            CheckedAtUtc = plannedStart,
            EligibilitySnapshot = JsonSerializer.Serialize(decision),
            Status = "active"
        };
        trip.Status = TripStatuses.Assigned;
        db.Assignments.Add(assignment);
        await db.SaveChangesAsync(ct);
        await ApiHelpers.AuditAsync(db, tenant, "Assignment", assignment.Id, "create", null,
            new { assignment.TripId, assignment.DriverId, assignment.VehicleId }, ct);
        return Results.Created($"/api/v1/assignments/{assignment.Id}", new
        {
            assignment.Id,
            assignment.TripId,
            assignment.DriverId,
            assignment.VehicleId,
            assignment.CheckedAtUtc,
            assignment.Status,
            Eligibility = decision
        });
    }

    private static async Task<IResult> CancelAssignment(
        Guid id, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var assignment = await db.Assignments.FirstOrDefaultAsync(a => a.Id == id, ct);
        if (assignment is null) return ApiProblems.NotFound();
        if (assignment.Status != "active")
        {
            return ApiProblems.Conflict("INVALID_TRANSITION", "Only an active assignment can be cancelled.");
        }

        assignment.Status = "cancelled";
        assignment.CancelledAtUtc = DateTime.UtcNow;
        var trip = await db.Trips.FirstOrDefaultAsync(t => t.Id == assignment.TripId, ct);
        if (trip is not null && trip.Status == TripStatuses.Assigned) trip.Status = TripStatuses.Planned;
        await db.SaveChangesAsync(ct);
        await ApiHelpers.AuditAsync(db, tenant, "Assignment", assignment.Id, "cancel", null,
            new { assignment.Status, assignment.CancelledAtUtc }, ct);
        return Results.NoContent();
    }

    private static async Task<IResult> CreateTrip(
        TripCreateRequest request, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var errors = new List<ValidationError>();
        if (string.IsNullOrWhiteSpace(request.Reference))
        {
            errors.Add(new("reference", "Reference is required."));
        }

        if (string.IsNullOrWhiteSpace(request.Origin))
        {
            errors.Add(new("origin", "Origin is required."));
        }

        if (string.IsNullOrWhiteSpace(request.Destination))
        {
            errors.Add(new("destination", "Destination is required."));
        }

        if (request.PlannedEndUtc <= request.PlannedStartUtc)
        {
            errors.Add(new("plannedEndUtc", "The planned end must be after the planned start."));
        }

        if (errors.Count > 0) return ApiProblems.Validation(errors);

        var reference = request.Reference.Trim().ToUpperInvariant();
        if (await db.Trips.AnyAsync(t => t.Reference == reference, ct))
        {
            return ApiProblems.Conflict("DUPLICATE_TRIP_REFERENCE", "A trip with this reference already exists.");
        }

        var trip = new Trip
        {
            TenantId = tenant.TenantId,
            Reference = reference,
            Origin = request.Origin!.Trim(),
            Destination = request.Destination!.Trim(),
            RouteNotes = string.IsNullOrWhiteSpace(request.RouteNotes) ? null : request.RouteNotes.Trim(),
            Status = TripStatuses.Planned,
            PlannedStartUtc = DateTime.SpecifyKind(request.PlannedStartUtc, DateTimeKind.Utc),
            PlannedEndUtc = DateTime.SpecifyKind(request.PlannedEndUtc, DateTimeKind.Utc)
        };

        db.Trips.Add(trip);
        await db.SaveChangesAsync(ct);
        await ApiHelpers.AuditAsync(db, tenant, "Trip", trip.Id, "create", null,
            new { trip.Reference, trip.Origin, trip.Destination, trip.PlannedStartUtc, trip.PlannedEndUtc }, ct);
        return Results.Created($"/api/v1/trips/{trip.Id}", TripDto(trip));
    }

    private static async Task<IResult> GetTrip(Guid id, AppDbContext db, CancellationToken ct)
    {
        var trip = await db.Trips.AsNoTracking().FirstOrDefaultAsync(t => t.Id == id, ct);
        if (trip is null) return ApiProblems.NotFound();

        var assignment = await db.Assignments.AsNoTracking()
            .Where(a => a.TripId == id)
            .OrderByDescending(a => a.CreatedAtUtc)
            .FirstOrDefaultAsync(ct);

        string? driverName = null;
        string? driverCode = null;
        string? vehicleRegistration = null;
        EligibilityDecision? eligibility = null;

        if (assignment is not null)
        {
            driverName = await db.Drivers.AsNoTracking()
                .Where(d => d.Id == assignment.DriverId)
                .Select(d => d.NameEn)
                .FirstOrDefaultAsync(ct);
            driverCode = await db.Drivers.AsNoTracking()
                .Where(d => d.Id == assignment.DriverId)
                .Select(d => d.Code)
                .FirstOrDefaultAsync(ct);
            vehicleRegistration = await db.Vehicles.AsNoTracking()
                .Where(v => v.Id == assignment.VehicleId)
                .Select(v => v.Registration)
                .FirstOrDefaultAsync(ct);

            if (!string.IsNullOrWhiteSpace(assignment.EligibilitySnapshot))
            {
                try
                {
                    eligibility = JsonSerializer.Deserialize<EligibilityDecision>(
                        assignment.EligibilitySnapshot,
                        new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
                }
                catch (JsonException)
                {
                    eligibility = null;
                }
            }
        }

        return Results.Ok(new
        {
            trip.Id,
            trip.Reference,
            trip.Origin,
            trip.Destination,
            trip.RouteNotes,
            trip.Status,
            trip.PlannedStartUtc,
            trip.PlannedEndUtc,
            trip.StartedAtUtc,
            trip.CompletedAtUtc,
            assignment = assignment is null
                ? null
                : new
                {
                    assignment.Id,
                    assignment.Status,
                    assignment.CheckedAtUtc,
                    driverId = assignment.DriverId,
                    driverName,
                    driverCode,
                    vehicleId = assignment.VehicleId,
                    vehicleRegistration,
                    eligibility
                }
        });
    }

    private static async Task<IResult> AssignmentOptions(AppDbContext db, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var drivers = await db.Drivers.AsNoTracking()
            .Where(d => d.IsActive)
            .OrderBy(d => d.NameEn)
            .ToListAsync(ct);
        var vehicles = await db.Vehicles.AsNoTracking()
            .Where(v => v.IsActive)
            .OrderBy(v => v.Registration)
            .ToListAsync(ct);
        var documents = await db.Documents.AsNoTracking()
            .Where(d => d.IsActive)
            .ToListAsync(ct);

        var driverOptions = drivers.Select(driver =>
        {
            var licence = documents
                .Where(d => d.DriverId == driver.Id && d.DocumentType == DocumentTypes.Licence)
                .OrderByDescending(d => d.CreatedAtUtc)
                .FirstOrDefault();
            var status = licence is null ? "missing" : ApiHelpers.DocumentStatus(licence, now);
            var eligible = status is "valid" or "expiring";
            return new
            {
                driver.Id,
                driver.NameEn,
                driver.NameBn,
                driver.Code,
                licenceStatus = status,
                eligible,
                reason = eligible ? null : $"Licence {status}"
            };
        }).ToList();

        var vehicleOptions = vehicles.Select(vehicle =>
        {
            var registration = documents
                .Where(d => d.VehicleId == vehicle.Id && d.DocumentType == DocumentTypes.Registration)
                .OrderByDescending(d => d.CreatedAtUtc)
                .FirstOrDefault();
            var insurance = documents
                .Where(d => d.VehicleId == vehicle.Id && d.DocumentType == DocumentTypes.Insurance)
                .OrderByDescending(d => d.CreatedAtUtc)
                .FirstOrDefault();
            var registrationStatus = registration is null ? "missing" : ApiHelpers.DocumentStatus(registration, now);
            var insuranceStatus = insurance is null ? "missing" : ApiHelpers.DocumentStatus(insurance, now);
            var eligible = registrationStatus is "valid" or "expiring" &&
                           insuranceStatus is "valid" or "expiring";
            var reason = eligible
                ? null
                : registrationStatus is not ("valid" or "expiring")
                    ? $"Registration {registrationStatus}"
                    : $"Insurance {insuranceStatus}";
            return new
            {
                vehicle.Id,
                vehicle.Registration,
                registrationStatus,
                insuranceStatus,
                eligible,
                reason
            };
        }).ToList();

        return Results.Ok(new
        {
            drivers = driverOptions,
            vehicles = vehicleOptions,
            driversHidden = driverOptions.Count(d => !d.eligible),
            vehiclesHidden = vehicleOptions.Count(v => !v.eligible)
        });
    }

    private static object TripDto(Trip trip) => new
    {
        trip.Id,
        trip.Reference,
        trip.Origin,
        trip.Destination,
        trip.RouteNotes,
        trip.Status,
        trip.PlannedStartUtc,
        trip.PlannedEndUtc,
        trip.StartedAtUtc,
        trip.CompletedAtUtc
    };

    private static async Task<IResult> ListTrips(
        AppDbContext db, int? page, int? pageSize, CancellationToken ct)
    {
        var (p, s) = ApiHelpers.Page(page, pageSize);
        var query = db.Trips.AsNoTracking();
        var total = await query.CountAsync(ct);
        var items = await query.OrderByDescending(t => t.PlannedStartUtc)
            .Skip((p - 1) * s).Take(s)
            .Select(t => new
            {
                t.Id,
                t.Reference,
                t.Origin,
                t.Destination,
                t.Status,
                t.PlannedStartUtc,
                t.PlannedEndUtc,
                t.StartedAtUtc,
                t.CompletedAtUtc
            })
            .ToListAsync(ct);
        return ApiHelpers.Page(items, p, s, total);
    }

    private static object VehicleDto(Vehicle vehicle) => new
    {
        vehicle.Id,
        vehicle.Registration,
        vehicle.Make,
        vehicle.Model,
        vehicle.Year,
        vehicle.IsActive
    };

    private static List<ValidationError> VehicleErrors(VehicleRequest request)
    {
        var errors = new List<ValidationError>();
        if (string.IsNullOrWhiteSpace(request.Registration))
            errors.Add(new("registration", "Registration is required."));
        if (string.IsNullOrWhiteSpace(request.Make))
            errors.Add(new("make", "Make is required."));
        if (string.IsNullOrWhiteSpace(request.Model))
            errors.Add(new("model", "Model is required."));
        if (request.Year is < 1900 or > 2100)
            errors.Add(new("year", "Year must be between 1900 and 2100."));
        return errors;
    }

    private static object DriverDto(Driver driver, string? licenceStatus) => new
    {
        driver.Id,
        driver.Code,
        driver.NameEn,
        driver.NameBn,
        driver.Phone,
        driver.Email,
        driver.LicenceNumber,
        driver.PreferredLanguage,
        driver.IsActive,
        licenceStatus
    };

    private static object DocumentDto(Document document, DateTime nowUtc, string? owner = null) => new
    {
        document.Id,
        document.DriverId,
        document.VehicleId,
        document.DocumentType,
        document.Number,
        document.IssueDate,
        document.ExpiryDate,
        document.IsActive,
        document.SupersededById,
        status = ApiHelpers.DocumentStatus(document, nowUtc),
        owner,
        fileName = document.FileName,
        contentType = document.ContentType,
        fileSize = document.FileSize,
        hasFile = document.FileData is not null
    };

    private static async Task<Dictionary<Guid, string>> OwnerLabels(
        AppDbContext db, IReadOnlyCollection<Document> documents, CancellationToken ct)
    {
        var driverIds = documents.Where(d => d.DriverId is not null).Select(d => d.DriverId!.Value).Distinct().ToList();
        var vehicleIds = documents.Where(d => d.VehicleId is not null).Select(d => d.VehicleId!.Value).Distinct().ToList();

        var drivers = driverIds.Count == 0
            ? new Dictionary<Guid, string>()
            : await db.Drivers.AsNoTracking()
                .Where(d => driverIds.Contains(d.Id))
                .Select(d => new { d.Id, d.NameEn })
                .ToDictionaryAsync(d => d.Id, d => d.NameEn, ct);

        var vehicles = vehicleIds.Count == 0
            ? new Dictionary<Guid, string>()
            : await db.Vehicles.AsNoTracking()
                .Where(v => vehicleIds.Contains(v.Id))
                .Select(v => new { v.Id, v.Registration })
                .ToDictionaryAsync(v => v.Id, v => v.Registration, ct);

        var labels = new Dictionary<Guid, string>();
        foreach (var document in documents)
        {
            if (document.DriverId is not null && drivers.TryGetValue(document.DriverId.Value, out var driver))
            {
                labels[document.Id] = driver;
            }
            else if (document.VehicleId is not null && vehicles.TryGetValue(document.VehicleId.Value, out var vehicle))
            {
                labels[document.Id] = vehicle;
            }
        }

        return labels;
    }
}
