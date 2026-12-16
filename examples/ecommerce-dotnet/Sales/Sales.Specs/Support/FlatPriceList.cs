using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Pricing.PriceLists;
using MyCompany.ECommerce.Sales.Products;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>Every product costs 10 PLN for a single unit, 100 PLN for a box and 3000 PLN for a pallet.</summary>
internal sealed class FlatPriceList : PriceListRepository
{
    private static Money PriceOf(AmountUnit unit) => unit switch
    {
        AmountUnit.Unit => Sample.Pln(10),
        AmountUnit.Box => Sample.Pln(100),
        AmountUnit.Pallet => Sample.Pln(3000),
        _ => throw new ArgumentOutOfRangeException(nameof(unit), unit, null)
    };

    public Task<Money> GetBasePriceFor(ClientId clientId, ProductAmount productAmount) =>
        Task.FromResult(PriceOf(productAmount.Amount.Unit) * productAmount.Amount.Value);

    public Task<BasePrices> GetBasePricesFor(ClientId clientId, ImmutableArray<ProductAmount> productAmounts) =>
        Task.FromResult(BasePrices.Of(productAmounts.Select(amount =>
            new BasePrice(amount.ProductUnit, PriceOf(amount.Amount.Unit)))));
}
