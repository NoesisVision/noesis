using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.SalesChannels;

namespace MyCompany.ECommerce.Sales.Specs.Pricing;

using CalculatePriceBehavior = Behavior<
    (ClientId, SalesChannel, ProductAmount, Currency),
    Quote>;

internal static class CalculatePricesBehaviors
{
    public static readonly CalculatePriceBehavior CalculatePrice =
        Bdd.Behavior((
                CalculatePrices prices,
                ClientId clientId,
                SalesChannel salesChannel,
                ProductAmount productAmount,
                Currency currency) =>
            prices.For(clientId, salesChannel, productAmount, currency));
}
