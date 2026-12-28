using MyCompany.ECommerce.Sales.Products;

namespace MyCompany.ECommerce.Sales.Pricing.Discounts;

[Layer("Domain")]
[DomainService]
internal sealed class ClientLevelDiscounts(
    PercentageDiscount baseDiscount,
    IEnumerable<ProductDiscount> productDiscounts) : OfferModifier, QuoteModifier
{
    private readonly ImmutableDictionary<ProductUnit, Discount> _productDiscounts =
        productDiscounts.ToImmutableDictionary(
            discount => discount.ProductUnit,
            discount => discount.Discount);

    public Offer ApplyOn(Offer offer) => offer.ApplyToEachQuote(this);

    public Quote ApplyOn(Quote quote)
    {
        var productAmount = quote.ProductAmount;
        return _productDiscounts.TryGetValue(productAmount.ProductUnit, out var discount)
            ? quote.Apply(discount)
            : quote.Apply(baseDiscount);
    }
}
