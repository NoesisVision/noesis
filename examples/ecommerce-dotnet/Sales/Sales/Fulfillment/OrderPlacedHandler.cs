using MyCompany.ECommerce.Sales.OnlineOrdering;
using NoesisVision.Annotations;

namespace MyCompany.ECommerce.Sales.Fulfillment;

using OnlineOrderPlaced = OrderPlaced;
using WholesaleOrderPlaced = WholesaleOrdering.OrderPlaced;

[Layer("Application")]
[ApplicationService]
internal sealed class OrderPlacedHandler : EventSubscriber<OnlineOrderPlaced>, EventSubscriber<WholesaleOrderPlaced>
{
    [ExcludeFromScan]
    public Task Handle(Message message) => message switch
    {
        OnlineOrderPlaced onlineOrderPlaced => Handle(onlineOrderPlaced),
        WholesaleOrderPlaced wholesaleOrderPlaced => Handle(wholesaleOrderPlaced),
        _ => throw new ArgumentOutOfRangeException(nameof(message), message, null)
    };

    [Behavior("Fulfill online order")]
    public Task Handle(OnlineOrderPlaced domainEvent)
    {
        throw new NotImplementedException();
    }

    [Behavior("Fulfill wholesale order")]
    public Task Handle(WholesaleOrderPlaced domainEvent)
    {
        throw new NotImplementedException();
    }
}
