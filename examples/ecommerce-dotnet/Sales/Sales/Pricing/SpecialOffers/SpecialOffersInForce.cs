using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Pricing.SpecialOffers;

[Layer("Domain")]
[Provider]
public interface SpecialOffersInForce
{
    Task<bool> IsThreeForTwoInForce();
    Task<bool> IsEverySecondBoxForHalfPriceInForce();
}
