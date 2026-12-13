using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Acme.Api.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddRowLevelSecurity : Migration
    {
        private static readonly string[] TenantTables =
        [
            "Users", "RefreshTokens", "Drivers", "Vehicles", "Documents", "Trips",
            "Assignments", "WarningEpisodes", "RuleEvaluationRuns", "LetterTemplates",
            "LetterRules", "LetterRuleConflictKeys", "Letters", "LetterSuppressions",
            "OutboxMessages", "IdempotencyRecords", "AuditEntries"
        ];

        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(
                """
                CREATE FUNCTION dbo.fn_TenantAccess(@TenantId uniqueidentifier)
                RETURNS TABLE
                WITH SCHEMABINDING
                AS
                RETURN
                    SELECT 1 AS allowed
                    WHERE @TenantId = CAST(SESSION_CONTEXT(N'TenantId') AS uniqueidentifier)
                       OR CAST(SESSION_CONTEXT(N'TenantBypass') AS nvarchar(1)) = N'1';
                """);

            var predicates = string.Join(
                ",\n",
                TenantTables.Select(table =>
                    $"    ADD FILTER PREDICATE dbo.fn_TenantAccess(TenantId) ON dbo.[{table}]"));

            migrationBuilder.Sql(
                $"""
                CREATE SECURITY POLICY dbo.TenantFilterPolicy
                {predicates}
                WITH (STATE = ON);
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("DROP SECURITY POLICY IF EXISTS dbo.TenantFilterPolicy;");
            migrationBuilder.Sql("DROP FUNCTION IF EXISTS dbo.fn_TenantAccess;");
        }
    }
}
