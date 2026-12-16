using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Pricing.SpecialOffers;

[Layer("Domain")]
[DomainService]
public abstract class SpecialOffer : OfferModifier, QuoteModifier
{
    private readonly bool _applies;
    private readonly OfferModifier _otherwise;

    protected SpecialOffer(bool applies, OfferModifier otherwise)
    {
        _applies = applies;
        _otherwise = otherwise;
    }

    public Offer ApplyOn(Offer offer) => _applies ? offer.Apply((QuoteModifier)this) : _otherwise.ApplyOn(offer);

    public abstract Quote ApplyOn(Quote quote);
}
