using MyCompany.ECommerce.Sales.OnlineOrdering;
using NoesisVision.TechToolkit.Application;

namespace MyCompany.ECommerce.Sales.Fulfillment;

using OnlineOrderPlaced = OrderPlaced;
using WholesaleOrderPlaced = WholesaleOrdering.OrderPlaced;
using NoesisVision.Annotations.Logical;
using NoesisVision.Annotations;

[Layer("Application")]
[ApplicationService]
public class OrderPlacedHandler : NoesisVision.TechToolkit.Application.EventHandler<OnlineOrderPlaced>, NoesisVision.TechToolkit.Application.EventHandler<WholesaleOrderPlaced>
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
