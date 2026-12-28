using MyCompany.ECommerce.Sales.Specs.Support;
using Xunit;

namespace MyCompany.ECommerce.Sales.Specs.OnlineOrdering;

public sealed class OnlineOrderingProcessAtApiLevel(SalesAtApiLevel sales)
    : OnlineOrderingProcess(sales.Driver), IClassFixture<SalesAtApiLevel>;
