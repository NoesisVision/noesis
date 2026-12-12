using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.SalesChannels;
using MyCompany.ECommerce.TechnicalStuff.Domain;
using MyCompany.ECommerce.TechnicalStuff.Application;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[ApplicationService]
public class CreateOrderHandler(
    Order.Repository orders,
    OrderEventsOutbox eventsOutbox,
    Order.Factory orderFactory)
    : CommandHandler<CreateOrder, OrderCreated>
{
    private readonly Order.Factory _orderFactory = orderFactory;
    [Behavior("Create wholesale order")]
    public async Task<OrderCreated> Handle(CreateOrder command)
    {
        var clientId = command.ClientId;
        var order = await _orderFactory.NewWithMaxTotalCostFor(clientId);
        var orderHeader = new OrderHeader(order.Id, clientId, invoicingDetails: null, notes: []);
        await orders.Save(order);
        await orders.Save(orderHeader);
        var orderCreated = CreateEventFrom(order, clientId);
        eventsOutbox.Add(orderCreated);
        return orderCreated;
    }

    private static OrderCreated CreateEventFrom(Order order, ClientId clientId) =>
        new(order.Id.Value, clientId.Value, SalesChannel.Wholesale.ToString());
}
