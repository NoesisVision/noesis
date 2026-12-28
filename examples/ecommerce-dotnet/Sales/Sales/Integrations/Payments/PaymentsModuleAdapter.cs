using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Orders;

namespace MyCompany.ECommerce.Sales.Integrations.Payments;

[Layer("Adapters")]
[OutAdapter]
[ConnectsTo("Payments")]
internal sealed class PaymentsModuleAdapter : PaymentsModule
{
    public void AddPaymentRequestFor(OrderId orderId, Money amount) => throw new NotImplementedException();
}
