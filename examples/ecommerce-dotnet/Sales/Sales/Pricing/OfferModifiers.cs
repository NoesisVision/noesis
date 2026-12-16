using MyCompany.ECommerce.Sales.Pricing.Discounts;
using MyCompany.ECommerce.Sales.Pricing.SpecialOffers;
using MyCompany.ECommerce.Sales.SalesChannels;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Pricing;

[Layer("Domain")]
[Factory]
public class OfferModifiers(DiscountsRepository discountsRepository, SpecialOffersInForce specialOffers)
{
    public async Task<OfferModifier> ChooseFor(OfferRequest offerRequest)
    {
        var (threeForTwo, everySecondBoxForHalfPrice) = await (
            specialOffers.IsThreeForTwoInForce(),
            specialOffers.IsEverySecondBoxForHalfPriceInForce());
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
        var (clientLevelDiscounts, productLevelDiscounts) = await (
            discountsRepository.GetFor(offerRequest.ClientId),
            discountsRepository.GetFor(offerRequest.ProductAmounts));

        return new IndividualSalesConditions(clientLevelDiscounts, productLevelDiscounts);
    }

    private Task<ProductLevelDiscounts> GetProductLevelDiscounts(OfferRequest offerRequest) => 
        discountsRepository.GetFor(offerRequest.ProductAmounts);
}