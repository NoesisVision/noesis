using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Orders;
using NoesisVision.Annotations.Domain;

namespace MyCompany.ECommerce.Sales.Integrations.Payments;

[ExternalSystemIntegration("Payments")]
public interface PaymentsModule
{
    void AddPaymentRequestFor(OrderId orderId, Money amount);
}
