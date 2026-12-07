using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.SalesChannels;
using MyCompany.ECommerce.TechnicalStuff;
using MyCompany.ECommerce.TechnicalStuff.Domain;
using MyCompany.ECommerce.TechnicalStuff.Application;
using NoesisVision.Annotations.People;
using NoesisVision.Annotations.Domain.DDD;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[DddApplicationService]
public class GetOfferHandler(
    Order.Repository orders,
    CalculatePrices calculatePrices)
    : CommandHandler<GetOffer, OfferCalculated>
{
    [Actor(Actors.WholesaleClient)]
    public async Task<OfferCalculated> Handle(GetOffer command)
    {
            var (orderId, currency) = CreateDomainModelFrom(command);
            var order = await orders.GetBy(orderId);
            var clientId = await GetClient(orderId);
            var offer = await calculatePrices.For(clientId, SalesChannel.Wholesale, order.ProductAmounts, currency);
            return CreateEventFrom(orderId, offer);
        }

    private static (OrderId, Currency) CreateDomainModelFrom(GetOffer command) => (
        new OrderId(command.OrderId), command.CurrencyCode.ToDomainModel<Currency>());

    private async Task<ClientId> GetClient(OrderId orderId)
    {
            var orderHeader = await orders.GetHeaderBy(orderId);
            return orderHeader.ClientId;
        }

    private static OfferCalculated CreateEventFrom(OrderId orderId, Offer offer) => new(
        orderId.Value, [.. offer.Quotes.Select(quote => quote.ToDto())]);
}
