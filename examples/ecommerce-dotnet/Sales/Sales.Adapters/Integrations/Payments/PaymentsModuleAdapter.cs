using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Integrations.Payments;
using MyCompany.ECommerce.Sales.Orders;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Adapters.Integrations.Payments;

[OutAdapter]
[ConnectsTo("Payments")]
public class PaymentsModuleAdapter : PaymentsModule
{
    public void AddPaymentRequestFor(OrderId orderId, Money amount) => throw new NotImplementedException();
}
