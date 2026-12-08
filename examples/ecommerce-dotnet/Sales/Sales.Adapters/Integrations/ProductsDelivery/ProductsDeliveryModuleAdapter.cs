using MyCompany.ECommerce.Sales.Integrations.ProductsDelivery;
using MyCompany.ECommerce.Sales.Orders;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Adapters.Integrations.ProductsDelivery;

[OutAdapter]
[ConnectsTo("Products Delivery")]
public class ProductsDeliveryModuleAdapter : ProductsDeliveryModule
{
    public void AddDeliveryRequestFor(AllOrderDetails orderDetails) => throw new NotImplementedException();
}
