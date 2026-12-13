namespace Acme.Api.Api;

public static class EndpointMapping
{
    public static WebApplication MapApiEndpoints(this WebApplication app)
    {
        IdentityEndpoints.Map(app);
        FleetEndpoints.Map(app);
        MobileEndpoints.Map(app);
        RuleEndpoints.Map(app);
        return app;
    }
}
