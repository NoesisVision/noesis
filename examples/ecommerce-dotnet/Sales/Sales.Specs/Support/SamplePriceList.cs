using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Pricing.PriceLists;
using MyCompany.ECommerce.Sales.Products;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>A price list a scenario fills: a product unit has no base price until the scenario gives one.</summary>
internal sealed class SamplePriceList : PriceListRepository
{
    private readonly Dictionary<ProductUnit, Money> _prices = [];

    public void Set(ProductUnit productUnit, Money price) => _prices[productUnit] = price;

    public Task<Money> GetBasePriceFor(ClientId clientId, ProductAmount productAmount) =>
        Task.FromResult(AllBasePrices().GetFor(productAmount));

    public Task<BasePrices> GetBasePricesFor(ClientId clientId, ImmutableArray<ProductAmount> productAmounts) =>
        Task.FromResult(AllBasePrices());

    private BasePrices AllBasePrices() =>
        BasePrices.Of(_prices.Select(price => new BasePrice(price.Key, price.Value)));
}
