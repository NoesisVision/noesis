using MyCompany.ECommerce.Sales.Orders;

namespace MyCompany.ECommerce.Sales.Integrations.ProductsDelivery;

[Layer("Adapters")]
[OutAdapter]
[ConnectsTo("Products Delivery")]
internal sealed class ProductsDeliveryModuleAdapter : ProductsDeliveryModule
{
    public void AddDeliveryRequestFor(AllOrderDetails orderDetails) => throw new NotImplementedException();
}
