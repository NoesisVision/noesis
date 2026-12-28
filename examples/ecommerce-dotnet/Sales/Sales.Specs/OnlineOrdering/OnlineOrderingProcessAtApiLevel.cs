using MyCompany.ECommerce.Sales.Specs.Support;

namespace MyCompany.ECommerce.Sales.Specs.OnlineOrdering;

public sealed class OnlineOrderingProcessAtApiLevel(SalesAtApiLevel sales)
    : OnlineOrderingProcess(sales.Driver), IClassFixture<SalesAtApiLevel>;
