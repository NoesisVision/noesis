using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Pricing.SpecialOffers;

[DomainService]
public class ThreeForTwo : SpecialOffer
{
    public static ThreeForTwo Or(OfferModifier fallbackModifier) => new(fallbackModifier);

    private ThreeForTwo(OfferModifier fallbackModifier) : base(fallbackModifier)
    {
    }

    public override Offer ApplyOn(Offer offer)
    {
        // implementation coming soon
        return base.ApplyOn(offer);
    }
}