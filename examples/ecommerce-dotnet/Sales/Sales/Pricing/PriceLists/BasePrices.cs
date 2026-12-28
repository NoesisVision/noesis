using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Products;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit;

namespace MyCompany.ECommerce.Sales.Pricing.PriceLists;

[Layer("Domain")]
[ValueObject]
public readonly struct BasePrices
{
    private readonly ImmutableDictionary<ProductUnit, Money> _prices;

    private BasePrices(IEnumerable<BasePrice> prices) =>
        _prices = prices.ToImmutableDictionary(
            price => price.ProductUnit,
            price => price.Price);

    public static BasePrices Of(IEnumerable<BasePrice> prices) => new(prices);

    public Money GetFor(ProductAmount productAmount) =>
        _prices.TryGetValue(productAmount.ProductUnit, out var price)
            ? price * productAmount.Amount.Value
            : throw new DomainError("A product has no base price in the requested unit.");
}
