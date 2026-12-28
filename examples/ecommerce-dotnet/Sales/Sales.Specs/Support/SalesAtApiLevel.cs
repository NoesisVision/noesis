namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>
/// The application at API level: a step sends a request to its running HTTP server, and the orders are in the database.
/// </summary>
public sealed class SalesAtApiLevel(SalesDatabase database) : SalesApp(Level.Api, database);
