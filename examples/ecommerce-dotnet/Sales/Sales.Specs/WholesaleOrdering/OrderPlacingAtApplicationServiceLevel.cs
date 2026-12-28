using MyCompany.ECommerce.Sales.Specs.Support;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

public sealed class OrderPlacingAtApplicationServiceLevel(SalesAtApplicationServiceLevel sales)
    : OrderPlacing(sales.Driver), IClassFixture<SalesAtApplicationServiceLevel>;
