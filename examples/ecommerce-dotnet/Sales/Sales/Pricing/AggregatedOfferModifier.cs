using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Pricing;

[Layer("Domain")]
public class AggregatedOfferModifier(List<OfferModifier> modifiers) : OfferModifier
{
    public Offer ApplyOn(Offer offer) => modifiers
        .Aggregate(offer, (current, modifier) => modifier.ApplyOn(current));
}
