using MyCompany.ECommerce.Sales.Specs.Support;
using Xunit;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

public sealed class OrderViewingAtApplicationServiceLevel(SalesAtApplicationServiceLevel sales)
    : OrderViewing(sales.Driver), IClassFixture<SalesAtApplicationServiceLevel>;
