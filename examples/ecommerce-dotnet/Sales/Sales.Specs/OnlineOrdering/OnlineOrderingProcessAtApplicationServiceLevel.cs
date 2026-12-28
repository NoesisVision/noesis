using MyCompany.ECommerce.Sales.Specs.Support;

namespace MyCompany.ECommerce.Sales.Specs.OnlineOrdering;

public sealed class OnlineOrderingProcessAtApplicationServiceLevel(SalesAtApplicationServiceLevel sales)
    : OnlineOrderingProcess(sales.Driver), IClassFixture<SalesAtApplicationServiceLevel>;
