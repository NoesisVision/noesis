using MyCompany.ECommerce.Sales.Pricing.SpecialOffers;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Pricing;

[Layer("Adapters")]
[OutAdapter]
[ConnectsTo("SalesDB")]
public class SqlSpecialOffersInForce : SpecialOffersInForce
{
    public Task<bool> IsThreeForTwoInForce() => throw new NotImplementedException();
    public Task<bool> IsEverySecondBoxForHalfPriceInForce() => throw new NotImplementedException();
}
