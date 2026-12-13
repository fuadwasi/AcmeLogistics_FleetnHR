namespace Acme.Api.Infrastructure;

/// <summary>
/// Startup migration and seeding run without a tenant. The interceptor marks
/// those connections so the RLS predicate allows them; request connections never
/// carry the bypass.
/// </summary>
public static class TenantBypass
{
    private static readonly AsyncLocal<bool> Enabled = new();

    public static bool IsEnabled => Enabled.Value;

    public static IDisposable Enable()
    {
        var previous = Enabled.Value;
        Enabled.Value = true;
        return new Scope(previous);
    }

    private sealed class Scope(bool previous) : IDisposable
    {
        public void Dispose() => Enabled.Value = previous;
    }
}
