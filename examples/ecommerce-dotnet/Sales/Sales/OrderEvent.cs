using MyCompany.ECommerce.Sales.Orders;

namespace MyCompany.ECommerce.Sales;

[Layer("Application")]
[Event]
internal interface OrderEvent : Event
{
    OrderId OrderId { get; }
}
