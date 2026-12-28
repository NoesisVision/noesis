using MyCompany.ECommerce.Sales.Specs.Support;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

public sealed class OrderPlacingAtApiLevel(SalesAtApiLevel sales) : OrderPlacing(sales.Driver), IClassFixture<SalesAtApiLevel>;
