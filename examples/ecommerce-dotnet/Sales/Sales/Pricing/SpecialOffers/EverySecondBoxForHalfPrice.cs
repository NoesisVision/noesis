using MyCompany.ECommerce.Sales.Products;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Pricing.SpecialOffers;

[Layer("Domain")]
[DomainService]
[Definition("*Every second box for half price*: of every two boxes of a product, the second costs half.")]
public class EverySecondBoxForHalfPrice : SpecialOffer
{
    private EverySecondBoxForHalfPrice(bool applies, OfferModifier otherwise) : base(applies, otherwise)
    {
    }

    public static EverySecondBoxForHalfPrice If(bool applies, OfferModifier otherwise) => new(applies, otherwise);

    public override Quote ApplyOn(Quote quote)
    {
        if (quote.ProductAmount.Amount.Unit != AmountUnit.Box)
            return quote;

        var boxes = quote.ProductAmount.Amount.Value;
        var halfPricedBoxes = boxes / 2;
        var allHalves = 2 * boxes;
        var paidHalves = allHalves - halfPricedBoxes;
        return quote.ChangePrice(quote.Price * paidHalves / allHalves);
    }
}
