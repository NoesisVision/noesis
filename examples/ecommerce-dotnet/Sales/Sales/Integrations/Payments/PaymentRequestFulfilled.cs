using MyCompany.ECommerce.Sales.Orders;

namespace MyCompany.ECommerce.Sales.Integrations.Payments;

[Layer("Application")]
[Event]
internal sealed record PaymentRequestFulfilled(OrderId OrderId) : OrderEvent;
