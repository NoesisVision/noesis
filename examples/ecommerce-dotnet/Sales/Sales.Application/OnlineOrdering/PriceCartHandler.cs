using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.SalesChannels;
using MyCompany.ECommerce.TechnicalStuff;
using MyCompany.ECommerce.TechnicalStuff.Domain;
using MyCompany.ECommerce.TechnicalStuff.Application;
using NoesisVision.Annotations.People;
using NoesisVision.Annotations.Domain.DDD;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[DddApplicationService]
public class PriceCartHandler(CalculatePrices calculatePrices) : CommandHandler<PriceCart, CartPriced>
{
    [Actor(Actors.RetailClient)]
    public async Task<CartPriced> Handle(PriceCart command)
    {
            var (clientId, currency, productAmounts) = CreateDomainModelFrom(command);
            var offer = await calculatePrices.For(clientId, SalesChannel.OnlineSale, productAmounts, currency);
            var cartPriced = CreateEventFrom(clientId, offer);
            return cartPriced;
        }

    private static (ClientId, Currency, ImmutableArray<ProductAmount>) CreateDomainModelFrom(
        PriceCart command) => (
        new ClientId(command.ClientId),
        command.Currency.ToDomainModel<Currency>(),
        [.. command.CartItems.Select(cartItem => cartItem.ToDomainModel())]);

    private static CartPriced CreateEventFrom(ClientId clientId, Offer offer) => new(
        DateTime.UtcNow,
        clientId.Value,
        offer.Currency.ToString(),
        [.. offer.Quotes.Select(quote => quote.ToDto())]);
}
