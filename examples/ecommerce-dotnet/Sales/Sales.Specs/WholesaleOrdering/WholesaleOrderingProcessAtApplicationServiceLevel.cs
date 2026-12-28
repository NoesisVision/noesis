using MyCompany.ECommerce.Sales.Specs.Support;
using Xunit;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

public sealed class WholesaleOrderingProcessAtApplicationServiceLevel(SalesAtApplicationServiceLevel sales)
    : WholesaleOrderingProcess(sales.Driver), IClassFixture<SalesAtApplicationServiceLevel>;
