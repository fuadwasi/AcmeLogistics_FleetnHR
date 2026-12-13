using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Acme.Api.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddWarningsAndRuleRuns : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "RuleEvaluationRuns",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    RuleId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    LastEvaluatedDhaka = table.Column<DateOnly>(type: "date", nullable: false),
                    LastRunUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    TenantId = table.Column<Guid>(type: "uniqueidentifier", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_RuleEvaluationRuns", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "WarningEpisodes",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    DriverId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Reason = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                    CreatedByUserId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    TenantId = table.Column<Guid>(type: "uniqueidentifier", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_WarningEpisodes", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_RuleEvaluationRuns_TenantId_RuleId",
                table: "RuleEvaluationRuns",
                columns: new[] { "TenantId", "RuleId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_WarningEpisodes_TenantId_DriverId_CreatedAtUtc",
                table: "WarningEpisodes",
                columns: new[] { "TenantId", "DriverId", "CreatedAtUtc" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "RuleEvaluationRuns");

            migrationBuilder.DropTable(
                name: "WarningEpisodes");
        }
    }
}
