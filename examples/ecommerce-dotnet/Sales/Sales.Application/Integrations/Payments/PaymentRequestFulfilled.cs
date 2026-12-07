namespace MyCompany.ECommerce.Sales.Integrations.Payments;

public readonly record struct PaymentRequestFulfilled(Guid OrderId) : OrderEvent;
