using MyCompany.ECommerce.Sales.Specs.Support;
using Xunit;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

public sealed class OrderCreationAtApplicationServiceLevel(SalesAtApplicationServiceLevel sales)
    : OrderCreation(sales.Driver), IClassFixture<SalesAtApplicationServiceLevel>;
