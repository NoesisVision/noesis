using MyCompany.ECommerce.Sales.Products;

namespace MyCompany.ECommerce.Sales.Pricing.Discounts;

[Layer("Domain")]
[DomainService]
internal sealed class ProductLevelDiscounts(IEnumerable<ProductDiscount> discounts) : OfferModifier, QuoteModifier
{
    private readonly ImmutableDictionary<ProductUnit, Discount> _discounts =
        discounts.ToImmutableDictionary(
            discount => discount.ProductUnit,
            discount => discount.Discount);

    public Offer ApplyOn(Offer offer) => offer.ApplyToEachQuote(this);

    public Quote ApplyOn(Quote quote)
    {
        var productAmount = quote.ProductAmount;
        return _discounts.TryGetValue(productAmount.ProductUnit, out var discount)
            ? quote.Apply(discount)
            : quote;
    }
}
