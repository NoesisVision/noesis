using NoesisVision.TechToolkit.Application;

namespace NoesisVision.TechToolkit.Api.Tests.Support;

public static class Ordering
{
    public static UseCase<PlaceOrder, OrderPlaced> Place(Orders orders) => new PlaceOrderHandler(orders).Handle;

    public static UseCase<CancelOrder, CancelOrder> Cancel(Orders orders) => async command =>
    {
        await new CancelOrderHandler(orders).Handle(command);
        return command;
    };
}
