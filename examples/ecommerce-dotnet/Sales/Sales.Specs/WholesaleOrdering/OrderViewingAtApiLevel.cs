using MyCompany.ECommerce.Sales.Specs.Support;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

public sealed class OrderViewingAtApiLevel(SalesAtApiLevel sales) : OrderViewing(sales.Driver), IClassFixture<SalesAtApiLevel>;
