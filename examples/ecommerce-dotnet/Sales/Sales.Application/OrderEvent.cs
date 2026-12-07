using MyCompany.ECommerce.TechnicalStuff.Application;

namespace MyCompany.ECommerce.Sales;

public interface OrderEvent : DomainEvent
{
    public Guid OrderId { get; }
}