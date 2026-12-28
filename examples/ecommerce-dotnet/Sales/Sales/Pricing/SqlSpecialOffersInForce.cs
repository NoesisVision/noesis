using MyCompany.ECommerce.Sales.Pricing.SpecialOffers;

namespace MyCompany.ECommerce.Sales.Pricing;

[Layer("Adapters")]
[OutAdapter]
[ConnectsTo("SalesDB")]
internal sealed class SqlSpecialOffersInForce : SpecialOffersInForce
{
    public Task<bool> IsThreeForTwoInForce() => throw new NotImplementedException();
    public Task<bool> IsEverySecondBoxForHalfPriceInForce() => throw new NotImplementedException();
}
