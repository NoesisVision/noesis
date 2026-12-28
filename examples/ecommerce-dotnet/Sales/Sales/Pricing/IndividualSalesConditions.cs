using MyCompany.ECommerce.Sales.Pricing.Discounts;

namespace MyCompany.ECommerce.Sales.Pricing;

[Layer("Domain")]
[DomainService]
internal sealed class IndividualSalesConditions(
    ClientLevelDiscounts clientLevelDiscounts,
    ProductLevelDiscounts productLevelDiscounts)
    : OfferModifier, QuoteModifier
{
    public Offer ApplyOn(Offer offer) => offer.ApplyToEachQuote(this);

    public Quote ApplyOn(Quote quote)
    {
        var withClientDiscount = clientLevelDiscounts.ApplyOn(quote);
        var withProductDiscount = productLevelDiscounts.ApplyOn(quote);

        return withClientDiscount.Price < withProductDiscount.Price ? withClientDiscount : withProductDiscount;
    }
}
