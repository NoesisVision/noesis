using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.SalesChannels;
using MyCompany.ECommerce.Sales.Time;
using MyCompany.ECommerce.TechnicalStuff;
using MyCompany.ECommerce.TechnicalStuff.Domain;
using MyCompany.ECommerce.TechnicalStuff.Application;
using NoesisVision.Annotations.Domain;
using NoesisVision.Annotations.People;
using NoesisVision.Annotations.Domain.DDD;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[DddApplicationService]
public class PlaceOrderHandler(
    CalculatePrices calculatePrices,
    Order.Repository repository,
    Order.Factory factory,
    OrderEventsOutbox eventsOutbox,
    Clock clock)
    : CommandHandler<PlaceOrder, OrderPlaced>
{
    [PublicContract]
    [Actor(Actors.RetailClient)]
    public async Task<OrderPlaced> Handle(PlaceOrder command)
    {
            var (clientId, offer) = CreateDomainModelFrom(command);
            var currentOffer = await calculatePrices.For(clientId,
                SalesChannel.OnlineSale,
                offer.ProductAmounts,
                offer.Currency);
            if (!offer.Equals(currentOffer)) throw new DomainError();
            var order = factory.ImmediatelyPlacedBasedOn(offer);
            var orderHeader = new OrderHeader
            {
                Id = order.Id,
                ClientId = clientId,
                InvoicingDetails = command.InvoicingDetails,
                Notes = []
            };
            await repository.Save(order);
            await repository.Save(orderHeader);
            var orderPlaced = CreateEventFrom(clientId, order, clock.Now);
            eventsOutbox.Add(orderPlaced);
            return orderPlaced;
        }

    private static (ClientId, Offer) CreateDomainModelFrom(PlaceOrder command) => (
        new ClientId(command.ClientId),
        Offer.FromQuotes(command.CurrencyCode.ToDomainModel<Currency>(),
            command.Quotes.Select(quote => quote.ToDomainModel())));

    private static OrderPlaced CreateEventFrom(ClientId clientId, Order order, DateTime placedOn) =>
        new(order.Id.Value, clientId.Value, placedOn);
}