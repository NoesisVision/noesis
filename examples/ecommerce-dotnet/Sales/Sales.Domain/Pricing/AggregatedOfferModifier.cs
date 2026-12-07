namespace MyCompany.ECommerce.Sales.Pricing;

public class AggregatedOfferModifier(List<OfferModifier> modifiers) : OfferModifier
{
    public Offer ApplyOn(Offer offer) => modifiers
        .Aggregate(offer, (current, modifier) => modifier.ApplyOn(current));
}
