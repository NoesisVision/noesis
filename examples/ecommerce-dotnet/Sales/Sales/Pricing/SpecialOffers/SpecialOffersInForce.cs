namespace MyCompany.ECommerce.Sales.Pricing.SpecialOffers;

[Layer("Domain")]
[Provider]
internal interface SpecialOffersInForce
{
    Task<bool> IsThreeForTwoInForce();
    Task<bool> IsEverySecondBoxForHalfPriceInForce();
}
