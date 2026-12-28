using MyCompany.ECommerce.Sales.Specs.Support;
using Xunit;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

public sealed class OnlineOrderInWholesaleOrderingAtApplicationServiceLevel(SalesAtApplicationServiceLevel sales)
    : OnlineOrderInWholesaleOrdering(sales.Driver), IClassFixture<SalesAtApplicationServiceLevel>;
