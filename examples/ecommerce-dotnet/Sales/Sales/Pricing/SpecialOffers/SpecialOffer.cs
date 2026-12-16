using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Pricing.SpecialOffers;

[Layer("Domain")]
[DomainService]
public class SpecialOffer : OfferModifier
{
    private readonly OfferModifier _fallbackModifier;

    protected SpecialOffer(OfferModifier fallbackModifier) => _fallbackModifier = fallbackModifier;

    public virtual Offer ApplyOn(Offer offer) => _fallbackModifier.ApplyOn(offer);
}