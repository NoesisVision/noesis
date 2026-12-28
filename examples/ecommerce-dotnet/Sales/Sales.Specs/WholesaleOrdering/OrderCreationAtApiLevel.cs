using MyCompany.ECommerce.Sales.Specs.Support;
using Xunit;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

public sealed class OrderCreationAtApiLevel(SalesAtApiLevel sales) : OrderCreation(sales.Driver), IClassFixture<SalesAtApiLevel>;
