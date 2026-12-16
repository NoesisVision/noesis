using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Pricing.SpecialOffers;

[Layer("Domain")]
[DomainService]
[Definition("*Three for two*: of every three units of a product, the client pays for two.")]
public class ThreeForTwo : SpecialOffer
{
    public static ThreeForTwo If(bool applies, OfferModifier otherwise) => new(applies, otherwise);

    private ThreeForTwo(bool applies, OfferModifier otherwise) : base(applies, otherwise)
    {
    }

    public override Quote ApplyOn(Quote quote)
    {
        var amount = quote.ProductAmount.Amount.Value;
        var paidAmount = amount - amount / 3;
        return quote.ChangePrice(quote.Price * paidAmount / amount);
    }
}
