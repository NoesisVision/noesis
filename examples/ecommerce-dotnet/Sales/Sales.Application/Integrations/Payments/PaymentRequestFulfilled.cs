using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Integrations.Payments;

[Event]
public readonly record struct PaymentRequestFulfilled(Guid OrderId) : OrderEvent;
