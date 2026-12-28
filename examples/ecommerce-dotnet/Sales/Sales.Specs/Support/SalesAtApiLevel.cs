namespace MyCompany.ECommerce.Sales.Specs.Support;

public sealed class SalesAtApiLevel(SalesDatabase database) : SalesApp(Level.Api, database);
