using MyCompany.ECommerce.Sales.Specs.Support;

namespace MyCompany.ECommerce.Sales.Specs.OnlineOrdering;

public sealed class CartPricingAtApplicationServiceLevel(SalesAtApplicationServiceLevel sales)
    : CartPricing(sales.Driver), IClassFixture<SalesAtApplicationServiceLevel>;
