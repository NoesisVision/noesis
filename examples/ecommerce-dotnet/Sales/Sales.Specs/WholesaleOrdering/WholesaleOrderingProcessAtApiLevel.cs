using MyCompany.ECommerce.Sales.Specs.Support;
using Xunit;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

public sealed class WholesaleOrderingProcessAtApiLevel(SalesAtApiLevel sales)
    : WholesaleOrderingProcess(sales.Driver), IClassFixture<SalesAtApiLevel>;
