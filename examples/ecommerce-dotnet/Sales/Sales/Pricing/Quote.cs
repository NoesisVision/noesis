using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Products;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Pricing;

[Layer("Domain")]
[ValueObject]
public readonly record struct Quote(ProductAmount ProductAmount, Money Price)
{
    internal Quote Apply<TPriceModifier>(TPriceModifier priceModifier)
        where TPriceModifier : struct, PriceModifier => new(ProductAmount, priceModifier.ApplyOn(Price));

    internal Quote Apply(QuoteModifier quoteModifier) => quoteModifier.ApplyOn(this);

    public Quote ChangePrice(Money newPrice) => new(ProductAmount, newPrice);

    public static Quote operator +(Quote x, Quote y) => new(x.ProductAmount + y.ProductAmount, x.Price + y.Price);

    public override string ToString() => $"{ProductAmount} - {Price}";
}
