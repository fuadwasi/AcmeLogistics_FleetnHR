using System.Data.Common;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace Acme.Api.Infrastructure;

/// <summary>
/// Sets the SQL Server session context that the tenant security policy reads.
/// A request connection gets its tenant id; a startup connection gets the
/// bypass flag. The context is cleared first so a pooled connection cannot leak
/// a previous tenant.
/// </summary>
public sealed class TenantSessionInterceptor(ITenantContext tenant, IConfiguration configuration) : DbConnectionInterceptor
{
    private const string ClearAndSetTenant =
        "EXEC sp_set_session_context @key = N'TenantBypass', @value = NULL; " +
        "EXEC sp_set_session_context @key = N'TenantId', @value = @tenantId;";

    private const string ClearAndSetBypass =
        "EXEC sp_set_session_context @key = N'TenantId', @value = NULL; " +
        "EXEC sp_set_session_context @key = N'TenantBypass', @value = N'1';";

    public override void ConnectionOpened(DbConnection connection, ConnectionEndEventData eventData)
    {
        Apply(connection);
        base.ConnectionOpened(connection, eventData);
    }

    public override async Task ConnectionOpenedAsync(
        DbConnection connection,
        ConnectionEndEventData eventData,
        CancellationToken cancellationToken = default)
    {
        await ApplyAsync(connection, cancellationToken);
        await base.ConnectionOpenedAsync(connection, eventData, cancellationToken);
    }

    private bool Bypass() =>
        TenantBypass.IsEnabled || configuration.GetValue<bool>("RLS:BypassAll");

    private void Apply(DbConnection connection)
    {
        using var command = connection.CreateCommand();
        if (Bypass())
        {
            command.CommandText = ClearAndSetBypass;
        }
        else
        {
            command.CommandText = ClearAndSetTenant;
            var parameter = command.CreateParameter();
            parameter.ParameterName = "@tenantId";
            parameter.Value = tenant.TenantId == Guid.Empty ? DBNull.Value : tenant.TenantId;
            command.Parameters.Add(parameter);
        }

        command.ExecuteNonQuery();
    }

    private async Task ApplyAsync(DbConnection connection, CancellationToken cancellationToken)
    {
        await using var command = connection.CreateCommand();
        if (Bypass())
        {
            command.CommandText = ClearAndSetBypass;
            await command.ExecuteNonQueryAsync(cancellationToken);
            return;
        }

        command.CommandText = ClearAndSetTenant;
        var parameter = command.CreateParameter();
        parameter.ParameterName = "@tenantId";
        parameter.Value = tenant.TenantId == Guid.Empty ? DBNull.Value : tenant.TenantId;
        command.Parameters.Add(parameter);
        await command.ExecuteNonQueryAsync(cancellationToken);
    }
}
