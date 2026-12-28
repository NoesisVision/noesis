using NoesisVision.TechToolkit.Application;

namespace NoesisVision.TechToolkit.Api.Tests.Support;

public sealed class PlaceOrderHandler(Orders orders) : CommandHandler<PlaceOrder, OrderPlaced>
{
    public Task<OrderPlaced> Handle(PlaceOrder command)
    {
        orders.Add(command.CustomerId.Value);
        return Task.FromResult(new OrderPlaced(command.CustomerId.Value));
    }
}
