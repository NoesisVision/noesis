using MyCompany.ECommerce.Sales.OnlineOrdering;
using MyCompany.ECommerce.TechnicalStuff.Application;
using NoesisVision.Annotations.Domain.DDD;

namespace MyCompany.ECommerce.Sales.Fulfillment;

using OnlineOrderPlaced = OrderPlaced;
using WholesaleOrderPlaced = WholesaleOrdering.OrderPlaced;

[DddApplicationService]
public class OrderPlacedHandler : DomainEventHandler<OnlineOrderPlaced>, DomainEventHandler<WholesaleOrderPlaced>
{
    public Task Handle(Message message) => message switch
    {
        OnlineOrderPlaced onlineOrderPlaced => Handle(onlineOrderPlaced),
        WholesaleOrderPlaced wholesaleOrderPlaced => Handle(wholesaleOrderPlaced),
        _ => throw new ArgumentOutOfRangeException(nameof(message), message, null)
    };

    public Task Handle(OnlineOrderPlaced domainEvent)
    {
        throw new NotImplementedException();
    }

    public Task Handle(WholesaleOrderPlaced domainEvent)
    {
        throw new NotImplementedException();
    }
}
