namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>
/// The application at the level of its application services: a step runs a use case from its DI container, and the orders
/// are in memory.
/// </summary>
public sealed class SalesAtApplicationServiceLevel() : SalesApp(Level.ApplicationService);
