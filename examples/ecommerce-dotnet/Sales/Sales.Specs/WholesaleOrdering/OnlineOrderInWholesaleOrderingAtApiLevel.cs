using MyCompany.ECommerce.Sales.Specs.Support;
using Xunit;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

public sealed class OnlineOrderInWholesaleOrderingAtApiLevel(SalesAtApiLevel sales)
    : OnlineOrderInWholesaleOrdering(sales.Driver), IClassFixture<SalesAtApiLevel>;
