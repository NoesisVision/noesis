using MyCompany.ECommerce.Sales.Pricing.Discounts;
using MyCompany.ECommerce.Sales.Pricing.SpecialOffers;
using MyCompany.ECommerce.Sales.SalesChannels;

namespace MyCompany.ECommerce.Sales.Pricing;

[Layer("Domain")]
[Factory]
internal sealed class OfferModifiers(DiscountsRepository discountsRepository, SpecialOffersInForce specialOffers)
{
    public async Task<OfferModifier> ChooseFor(OfferRequest offerRequest)
    {
        var threeForTwo = await specialOffers.IsThreeForTwoInForce();
        var everySecondBoxForHalfPrice = await specialOffers.IsEverySecondBoxForHalfPriceInForce();
        return ThreeForTwo.If(threeForTwo, otherwise:
            EverySecondBoxForHalfPrice.If(everySecondBoxForHalfPrice, otherwise:
                CanApplyIndividualSalesConditions(offerRequest)
                    ? await GetIndividualSalesConditions(offerRequest)
                    : await GetProductLevelDiscounts(offerRequest)));
    }

    private static bool CanApplyIndividualSalesConditions(OfferRequest offerRequest) =>
        offerRequest.SalesChannel == SalesChannel.Wholesale;

    private async Task<OfferModifier> GetIndividualSalesConditions(OfferRequest offerRequest)
    {
        var clientLevelDiscounts = await discountsRepository.GetFor(offerRequest.ClientId);
        var productLevelDiscounts = await discountsRepository.GetFor(offerRequest.ProductAmounts);
        return new IndividualSalesConditions(clientLevelDiscounts, productLevelDiscounts);
    }

    private Task<ProductLevelDiscounts> GetProductLevelDiscounts(OfferRequest offerRequest) =>
        discountsRepository.GetFor(offerRequest.ProductAmounts);
}
