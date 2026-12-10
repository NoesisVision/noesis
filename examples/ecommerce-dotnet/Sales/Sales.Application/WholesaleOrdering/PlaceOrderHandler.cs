using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Time;
using MyCompany.ECommerce.TechnicalStuff.Application;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[ApplicationService]
public class PlaceOrderHandler(
    Order.Repository orders,
    Clock clock,
    OrderEventsOutbox eventsOutbox)
    : CommandHandler<PlaceOrder, OrderPlaced>
{
    [Behavior("Place wholesale order")]
    public async Task<OrderPlaced> Handle(PlaceOrder command)
    {
            var orderId = CreateDomainModelFrom(command);
            var order = await orders.GetBy(orderId);
            var now = clock.Now();
            order.Place(now);
            await orders.Save(order);
            var orderPlaced = await CreateEventFrom(order, now);
            eventsOutbox.Add(orderPlaced);
            return orderPlaced;
        }
        
    private static OrderId CreateDomainModelFrom(PlaceOrder command) => new OrderId(command.OrderId);

    private async Task<OrderPlaced> CreateEventFrom(Order order, DateTime placedOn)
    {
            var orderHeader = await orders.GetHeaderBy(order.Id);
            return new OrderPlaced(order.Id.Value, orderHeader.ClientId.Value, placedOn);
        }
}