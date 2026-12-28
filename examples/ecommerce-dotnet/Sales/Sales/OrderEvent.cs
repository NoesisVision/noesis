using MyCompany.ECommerce.Sales.Orders;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;

namespace MyCompany.ECommerce.Sales;

[Layer("Application")]
[Event]
public interface OrderEvent : Event
{
    public OrderId OrderId { get; }
}
