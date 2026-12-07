using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.SalesChannels;
using MyCompany.ECommerce.TechnicalStuff.Domain;
using MyCompany.ECommerce.TechnicalStuff.Application;
using NoesisVision.Annotations.People;
using NoesisVision.Annotations.Domain.DDD;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[DddApplicationService]
public class CreateOrderHandler(
    Order.Repository orders,
    OrderEventsOutbox eventsOutbox,
    Order.Factory orderFactory)
    : CommandHandler<CreateOrder, OrderCreated>
{
    private readonly Order.Factory _orderFactory = orderFactory;

    [Actor(Actors.WholesaleClient)]
    public async Task<OrderCreated> Handle(CreateOrder command)
    {
        var clientId = command.ClientId;
        var order = await _orderFactory.NewWithMaxTotalCostFor(clientId);
        var orderHeader = new OrderHeader { Id = order.Id, ClientId = clientId, Notes = [] };
        await orders.Save(order);
        await orders.Save(orderHeader);
        var orderCreated = CreateEventFrom(order, clientId);
        eventsOutbox.Add(orderCreated);
        return orderCreated;
    }

    private static OrderCreated CreateEventFrom(Order order, ClientId clientId) =>
        new(order.Id.Value, clientId.Value, SalesChannel.Wholesale.ToString());
}
