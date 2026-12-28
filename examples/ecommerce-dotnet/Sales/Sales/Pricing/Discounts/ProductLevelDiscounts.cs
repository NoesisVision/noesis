using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Products;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Pricing.Discounts;

[Layer("Domain")]
[DomainService]
public class ProductLevelDiscounts : OfferModifier, QuoteModifier
{
    private readonly ImmutableDictionary<ProductUnit, Discount> _discounts;

    private ProductLevelDiscounts(ImmutableDictionary<ProductUnit, Discount> discounts) =>
        _discounts = discounts;

    public static ProductLevelDiscounts Of(IEnumerable<ProductDiscount> discounts) =>
        new(discounts.ToImmutableDictionary(
            discount => discount.ProductUnit,
            discount => discount.Discount));

    public Offer ApplyOn(Offer offer) => offer.ApplyToEachQuote(this);

    public Quote ApplyOn(Quote quote)
    {
        var productAmount = quote.ProductAmount;
        return _discounts.TryGetValue(productAmount.ProductUnit, out var discount)
            ? quote.Apply(discount)
            : quote;
    }
}
