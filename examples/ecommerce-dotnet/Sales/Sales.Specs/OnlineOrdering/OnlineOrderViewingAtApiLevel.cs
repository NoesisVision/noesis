using MyCompany.ECommerce.Sales.Specs.Support;
using Xunit;

namespace MyCompany.ECommerce.Sales.Specs.OnlineOrdering;

public sealed class OnlineOrderViewingAtApiLevel(SalesAtApiLevel sales)
    : OnlineOrderViewing(sales.Driver), IClassFixture<SalesAtApiLevel>;
