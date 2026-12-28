using MyCompany.ECommerce.Sales.Specs.Support;
using Xunit;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

public sealed class OrderPlacingAtApplicationServiceLevel(SalesAtApplicationServiceLevel sales)
    : OrderPlacing(sales.Driver), IClassFixture<SalesAtApplicationServiceLevel>;
