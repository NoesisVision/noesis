using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Pricing.SpecialOffers;

[DomainService]
public class EverySecondBoxForHalfPrice : SpecialOffer
{
    public static EverySecondBoxForHalfPrice Or(OfferModifier fallbackModifier) => new(fallbackModifier);

    private EverySecondBoxForHalfPrice(OfferModifier fallbackModifier) : base(fallbackModifier)
    {
    }

    public override Offer ApplyOn(Offer offer)
    {
        // implementation coming soon
        return base.ApplyOn(offer);
    }
}