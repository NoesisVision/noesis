using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Pricing.PriceLists;
using MyCompany.ECommerce.Sales.Products;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>Every unit of every product costs 100 PLN.</summary>
internal sealed class FlatPriceList : PriceListRepository
{
    private static readonly Money UnitPrice = new(100, Currency.PLN);

    public Task<Money> GetBasePriceFor(ClientId clientId, ProductAmount productAmount) =>
        Task.FromResult(UnitPrice * productAmount.Amount.Value);

    public Task<BasePrices> GetBasePricesFor(ClientId clientId, ImmutableArray<ProductAmount> productAmounts) =>
        Task.FromResult(BasePrices.Of(productAmounts.Select(amount => new BasePrice(amount.ProductUnit, UnitPrice))));
}
