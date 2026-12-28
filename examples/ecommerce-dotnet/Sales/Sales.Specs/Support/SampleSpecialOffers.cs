using MyCompany.ECommerce.Sales.Pricing.SpecialOffers;

namespace MyCompany.ECommerce.Sales.Specs.Support;

internal sealed class SampleSpecialOffers : SpecialOffersInForce
{
    public bool ThreeForTwo { get; set; }
    public bool EverySecondBoxForHalfPrice { get; set; }

    public Task<bool> IsThreeForTwoInForce() => Task.FromResult(ThreeForTwo);
    public Task<bool> IsEverySecondBoxForHalfPriceInForce() => Task.FromResult(EverySecondBoxForHalfPrice);
}
