using MyCompany.ECommerce.Sales.Specs.Support;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

public sealed class OnlineOrderInWholesaleOrderingAtApiLevel(SalesAtApiLevel sales)
    : OnlineOrderInWholesaleOrdering(sales.Driver), IClassFixture<SalesAtApiLevel>;
