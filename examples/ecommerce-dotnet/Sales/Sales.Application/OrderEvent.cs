using MyCompany.ECommerce.TechnicalStuff.Application;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales;

[Event]
public interface OrderEvent : DomainEvent
{
    public Guid OrderId { get; }
}
