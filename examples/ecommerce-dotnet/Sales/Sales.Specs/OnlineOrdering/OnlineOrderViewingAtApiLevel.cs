using MyCompany.ECommerce.Sales.Specs.Support;

namespace MyCompany.ECommerce.Sales.Specs.OnlineOrdering;

public sealed class OnlineOrderViewingAtApiLevel(SalesAtApiLevel sales)
    : OnlineOrderViewing(sales.Driver), IClassFixture<SalesAtApiLevel>;
