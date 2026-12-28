namespace MyCompany.ECommerce.Sales.Pricing.SpecialOffers;

[Layer("Domain")]
[DomainService]
internal abstract class SpecialOffer(bool applies, OfferModifier otherwise) : OfferModifier, QuoteModifier
{
    public Offer ApplyOn(Offer offer) => applies ? offer.ApplyToEachQuote(this) : otherwise.ApplyOn(offer);

    public abstract Quote ApplyOn(Quote quote);
}
