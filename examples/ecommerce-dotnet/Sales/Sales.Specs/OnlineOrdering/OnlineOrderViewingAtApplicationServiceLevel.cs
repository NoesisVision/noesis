using MyCompany.ECommerce.Sales.Specs.Support;

namespace MyCompany.ECommerce.Sales.Specs.OnlineOrdering;

public sealed class OnlineOrderViewingAtApplicationServiceLevel(SalesAtApplicationServiceLevel sales)
    : OnlineOrderViewing(sales.Driver), IClassFixture<SalesAtApplicationServiceLevel>;
