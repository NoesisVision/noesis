using MyCompany.ECommerce.Sales.Specs.Support;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

public sealed class WholesaleOrderingProcessAtApplicationServiceLevel(SalesAtApplicationServiceLevel sales)
    : WholesaleOrderingProcess(sales.Driver), IClassFixture<SalesAtApplicationServiceLevel>;
