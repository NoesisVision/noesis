using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Integrations.Payments;
using MyCompany.ECommerce.Sales.Orders;

namespace MyCompany.ECommerce.Sales.Adapters.Integrations.Payments;

public class PaymentsModuleAdapter : PaymentsModule
{
    public void AddPaymentRequestFor(OrderId orderId, Money amount) => throw new NotImplementedException();
}
