using System.Reflection;
using Acme.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace Acme.Api.Infrastructure;

public sealed class AppDbContext(
    DbContextOptions<AppDbContext> options,
    ITenantContext tenant) : DbContext(options)
{
    private readonly ITenantContext _tenant = tenant;

    public DbSet<Tenant> Tenants => Set<Tenant>();
    public DbSet<User> Users => Set<User>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<Driver> Drivers => Set<Driver>();
    public DbSet<Vehicle> Vehicles => Set<Vehicle>();
    public DbSet<Document> Documents => Set<Document>();
    public DbSet<Trip> Trips => Set<Trip>();
    public DbSet<WarningEpisode> WarningEpisodes => Set<WarningEpisode>();
    public DbSet<RuleEvaluationRun> RuleEvaluationRuns => Set<RuleEvaluationRun>();
    public DbSet<Assignment> Assignments => Set<Assignment>();
    public DbSet<LetterTemplate> LetterTemplates => Set<LetterTemplate>();
    public DbSet<LetterRule> LetterRules => Set<LetterRule>();
    public DbSet<LetterRuleConflictKey> LetterRuleConflictKeys => Set<LetterRuleConflictKey>();
    public DbSet<Letter> Letters => Set<Letter>();
    public DbSet<LetterSuppression> LetterSuppressions => Set<LetterSuppression>();
    public DbSet<OutboxMessage> OutboxMessages => Set<OutboxMessage>();
    public DbSet<IdempotencyRecord> IdempotencyRecords => Set<IdempotencyRecord>();
    public DbSet<AuditEntry> AuditEntries => Set<AuditEntry>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Tenant>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Code).HasMaxLength(40).IsRequired();
            entity.HasIndex(x => x.Code).IsUnique();
            entity.Property(x => x.Name).HasMaxLength(200).IsRequired();
            entity.Property(x => x.DefaultLanguage).HasMaxLength(2).IsRequired();
        });

        modelBuilder.Entity<User>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Email).HasMaxLength(320).IsRequired();
            entity.Property(x => x.PasswordHash).HasMaxLength(500).IsRequired();
            entity.Property(x => x.Role).HasMaxLength(40).IsRequired();
            entity.Property(x => x.Name).HasMaxLength(200).IsRequired();
            entity.Property(x => x.EmployeeId).HasMaxLength(40);
            entity.HasIndex(x => new { x.TenantId, x.Email }).IsUnique();
            entity.HasIndex(x => new { x.TenantId, x.EmployeeId })
                .IsUnique()
                .HasFilter("[EmployeeId] IS NOT NULL");
        });

        modelBuilder.Entity<RefreshToken>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.TokenHash).HasMaxLength(200).IsRequired();
            entity.HasIndex(x => x.TokenHash).IsUnique();
            entity.HasOne<User>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Driver>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Code).HasMaxLength(40).IsRequired();
            entity.Property(x => x.NameEn).HasMaxLength(200).IsRequired();
            entity.Property(x => x.NameBn).HasMaxLength(200).IsRequired();
            entity.Property(x => x.LicenceNumber).HasMaxLength(80).IsRequired();
            entity.Property(x => x.PreferredLanguage).HasMaxLength(2).IsRequired();
            entity.HasIndex(x => new { x.TenantId, x.Code }).IsUnique();
            entity.HasIndex(x => new { x.TenantId, x.NameEn });
            entity.HasIndex(x => new { x.TenantId, x.NameBn });
            entity.Property(x => x.RowVersion).IsRowVersion();
        });

        modelBuilder.Entity<Vehicle>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Registration).HasMaxLength(40).IsRequired();
            entity.HasIndex(x => new { x.TenantId, x.Registration }).IsUnique();
            entity.Property(x => x.RowVersion).IsRowVersion();
        });

        modelBuilder.Entity<Document>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.DocumentType).HasMaxLength(20).IsRequired();
            entity.Property(x => x.Number).HasMaxLength(80).IsRequired();
            entity.Property(x => x.FileName).HasMaxLength(260);
            entity.Property(x => x.ContentType).HasMaxLength(100);
            entity.HasIndex(x => new { x.TenantId, x.DriverId, x.VehicleId, x.DocumentType, x.IsActive });
            entity.HasIndex(x => new { x.TenantId, x.ExpiryDate });
            entity.ToTable(table =>
                table.HasCheckConstraint("CK_Document_Expiry", "[ExpiryDate] > [IssueDate]"));
        });

        modelBuilder.Entity<Trip>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Reference).HasMaxLength(40).IsRequired();
            entity.Property(x => x.Origin).HasMaxLength(200);
            entity.Property(x => x.Destination).HasMaxLength(200);
            entity.Property(x => x.RouteNotes).HasMaxLength(1000);
            entity.HasIndex(x => new { x.TenantId, x.Reference }).IsUnique();
            entity.HasIndex(x => new { x.TenantId, x.Status, x.PlannedStartUtc });
            entity.Property(x => x.RowVersion).IsRowVersion();
        });

        modelBuilder.Entity<WarningEpisode>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Reason).HasMaxLength(500).IsRequired();
            entity.HasIndex(x => new { x.TenantId, x.DriverId, x.CreatedAtUtc });
        });

        modelBuilder.Entity<RuleEvaluationRun>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.HasIndex(x => new { x.TenantId, x.RuleId }).IsUnique();
        });

        modelBuilder.Entity<Assignment>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.HasIndex(x => new { x.TenantId, x.TripId, x.Status });
            entity.HasOne<Trip>().WithMany().HasForeignKey(x => x.TripId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<LetterTemplate>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Code).HasMaxLength(80).IsRequired();
            entity.Property(x => x.Language).HasMaxLength(2).IsRequired();
            entity.Property(x => x.SubjectTemplate).HasMaxLength(500).IsRequired();
            entity.Property(x => x.BodyTemplate).HasMaxLength(4000).IsRequired();
            entity.HasIndex(x => new { x.TenantId, x.Code, x.Language, x.Version }).IsUnique();
        });

        modelBuilder.Entity<LetterRule>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Name).HasMaxLength(200).IsRequired();
            entity.Property(x => x.EventType).HasMaxLength(40).IsRequired();
            entity.Property(x => x.DocumentType).HasMaxLength(20).IsRequired();
            entity.Property(x => x.Direction).HasMaxLength(10).IsRequired();
            entity.Property(x => x.TemplateCode).HasMaxLength(80).IsRequired();
            entity.Property(x => x.LanguagePolicy).HasMaxLength(40).IsRequired();
            entity.Property(x => x.RecipientRoles).HasMaxLength(200).IsRequired();
            entity.Property(x => x.Status).HasMaxLength(20).IsRequired();
            entity.HasIndex(x => new { x.TenantId, x.RuleKey, x.Version }).IsUnique();
        });

        modelBuilder.Entity<LetterRuleConflictKey>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.EventType).HasMaxLength(40).IsRequired();
            entity.Property(x => x.DocumentType).HasMaxLength(20).IsRequired();
            entity.Property(x => x.TemplateCode).HasMaxLength(80).IsRequired();
            entity.Property(x => x.Language).HasMaxLength(2).IsRequired();
            entity.HasIndex(x => new { x.TenantId, x.EventType, x.DocumentType, x.TemplateCode, x.Language })
                .IsUnique()
                .HasFilter("[IsActive] = 1");
            entity.HasOne<LetterRule>().WithMany().HasForeignKey(x => x.RuleId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Letter>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.EventType).HasMaxLength(40).IsRequired();
            entity.Property(x => x.SubjectReference).HasMaxLength(200).IsRequired();
            entity.Property(x => x.Language).HasMaxLength(2).IsRequired();
            entity.Property(x => x.Subject).HasMaxLength(500).IsRequired();
            entity.Property(x => x.Body).HasMaxLength(8000).IsRequired();
            entity.Property(x => x.Status).HasMaxLength(20).IsRequired();
            entity.HasIndex(x => new { x.TenantId, x.DriverId, x.RuleKey, x.SubjectReference }).IsUnique();
            entity.HasIndex(x => new { x.TenantId, x.DriverId, x.EventType, x.SubjectReference, x.IssuedAtUtc });
            entity.HasIndex(x => new { x.TenantId, x.IssuedAtUtc });
        });

        modelBuilder.Entity<LetterSuppression>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.EventType).HasMaxLength(40).IsRequired();
            entity.Property(x => x.SubjectReference).HasMaxLength(200).IsRequired();
            entity.Property(x => x.Reason).HasMaxLength(500).IsRequired();
            entity.HasIndex(x => new { x.TenantId, x.DriverId, x.EventType, x.SubjectReference })
                .IncludeProperties(x => new { x.LiftDate, x.EvaluatedAtUtc, x.Reason, x.RuleKey });
        });

        modelBuilder.Entity<OutboxMessage>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Status).HasMaxLength(20).IsRequired();
            entity.Property(x => x.RecipientEmail).HasMaxLength(320).IsRequired();
            entity.Property(x => x.Subject).HasMaxLength(500).IsRequired();
            entity.Property(x => x.Body).HasMaxLength(8000).IsRequired();
            entity.HasIndex(x => new { x.TenantId, x.Status, x.NextAttemptUtc });
            entity.HasOne<Letter>().WithMany().HasForeignKey(x => x.LetterId).OnDelete(DeleteBehavior.Restrict);
            entity.Property(x => x.RowVersion).IsRowVersion();
        });

        modelBuilder.Entity<IdempotencyRecord>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Key).HasMaxLength(128).IsRequired();
            entity.Property(x => x.RequestHash).HasMaxLength(64).IsRequired();
            entity.Property(x => x.ResponseBody).HasMaxLength(8000).IsRequired();
            entity.HasIndex(x => new { x.TenantId, x.ActorId, x.Key }).IsUnique();
        });

        modelBuilder.Entity<AuditEntry>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Entity).HasMaxLength(80).IsRequired();
            entity.Property(x => x.Action).HasMaxLength(80).IsRequired();
            entity.HasIndex(x => new { x.TenantId, x.OccurredUtc });
        });

        ApplyTenantFilters(modelBuilder);
    }

    private void ApplyTenantFilters(ModelBuilder modelBuilder)
    {
        var method = typeof(AppDbContext)
            .GetMethod(nameof(SetTenantFilter), BindingFlags.Instance | BindingFlags.NonPublic)!;

        foreach (var entityType in modelBuilder.Model.GetEntityTypes()
                     .Where(t => typeof(TenantEntity).IsAssignableFrom(t.ClrType)))
        {
            method.MakeGenericMethod(entityType.ClrType).Invoke(this, [modelBuilder]);
        }
    }

    private void SetTenantFilter<TEntity>(ModelBuilder modelBuilder) where TEntity : TenantEntity
    {
        modelBuilder.Entity<TEntity>().HasQueryFilter(x => x.TenantId == _tenant.TenantId);
    }
}
