using MyCompany.ECommerce.Sales.Specs.Support;
using Xunit;

namespace MyCompany.ECommerce.Sales.Specs.OnlineOrdering;

public sealed class OnlineOrderingProcessAtApplicationServiceLevel(SalesAtApplicationServiceLevel sales)
    : OnlineOrderingProcess(sales.Driver), IClassFixture<SalesAtApplicationServiceLevel>;
