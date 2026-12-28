using MyCompany.ECommerce.Sales.OnlineOrdering;
using NoesisVision.Annotations;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Fulfillment;

// Inside the namespace, so that EventHandler is the one of the toolkit and not System.EventHandler.
using NoesisVision.TechToolkit.Application;
using OnlineOrderPlaced = OrderPlaced;
using WholesaleOrderPlaced = WholesaleOrdering.OrderPlaced;

[Layer("Application")]
[ApplicationService]
public class OrderPlacedHandler : EventHandler<OnlineOrderPlaced>, EventHandler<WholesaleOrderPlaced>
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
