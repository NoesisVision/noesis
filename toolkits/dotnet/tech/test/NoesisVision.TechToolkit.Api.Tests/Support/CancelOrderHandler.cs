using NoesisVision.TechToolkit.Application;

namespace NoesisVision.TechToolkit.Api.Tests.Support;

public sealed class CancelOrderHandler(Orders orders) : CommandHandler<CancelOrder>
{
    public Task Handle(CancelOrder command) =>
        orders.Remove(command.OrderId) ? Task.CompletedTask : throw new NotFoundException("Order", command.OrderId);
}
