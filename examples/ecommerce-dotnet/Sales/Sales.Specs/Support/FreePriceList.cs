using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Pricing.PriceLists;
using MyCompany.ECommerce.Sales.Products;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>Every product is free, for rules in which the cost of an order does not matter.</summary>
internal sealed class FreePriceList : PriceListRepository
{
    public Task<Money> GetBasePriceFor(ClientId clientId, ProductAmount productAmount) =>
        Task.FromResult(Money.Zero(Currency.PLN));

    public Task<BasePrices> GetBasePricesFor(ClientId clientId, ImmutableArray<ProductAmount> productAmounts) =>
        Task.FromResult(BasePrices.Of(productAmounts.Select(amount =>
            new BasePrice(amount.ProductUnit, Money.Zero(Currency.PLN)))));
}
