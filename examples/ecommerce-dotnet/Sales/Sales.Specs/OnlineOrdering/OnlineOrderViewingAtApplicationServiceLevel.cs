using MyCompany.ECommerce.Sales.Specs.Support;
using Xunit;

namespace MyCompany.ECommerce.Sales.Specs.OnlineOrdering;

public sealed class OnlineOrderViewingAtApplicationServiceLevel(SalesAtApplicationServiceLevel sales)
    : OnlineOrderViewing(sales.Driver), IClassFixture<SalesAtApplicationServiceLevel>;
