namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>
/// The level a scenario runs at: a behavior of an application service run on its use case from
/// the DI container, or a request to the API.
/// </summary>
public enum Level
{
    ApplicationService,
    Api
}
