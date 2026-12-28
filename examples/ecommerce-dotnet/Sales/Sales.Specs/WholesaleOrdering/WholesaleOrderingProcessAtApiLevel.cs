using MyCompany.ECommerce.Sales.Specs.Support;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

public sealed class WholesaleOrderingProcessAtApiLevel(SalesAtApiLevel sales)
    : WholesaleOrderingProcess(sales.Driver), IClassFixture<SalesAtApiLevel>;
