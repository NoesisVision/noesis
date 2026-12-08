using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Orders;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Integrations.Payments;

[Gateway]
public interface PaymentsModule
{
    void AddPaymentRequestFor(OrderId orderId, Money amount);
}
