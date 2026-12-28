using MyCompany.ECommerce.Sales.Specs.Support;

namespace MyCompany.ECommerce.Sales.Specs.OnlineOrdering;

public sealed class CartPricingAtApiLevel(SalesAtApiLevel sales) : CartPricing(sales.Driver), IClassFixture<SalesAtApiLevel>;
