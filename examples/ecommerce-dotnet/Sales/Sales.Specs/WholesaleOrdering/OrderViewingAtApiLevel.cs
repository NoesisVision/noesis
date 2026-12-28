using MyCompany.ECommerce.Sales.Specs.Support;
using Xunit;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

public sealed class OrderViewingAtApiLevel(SalesAtApiLevel sales) : OrderViewing(sales.Driver), IClassFixture<SalesAtApiLevel>;
