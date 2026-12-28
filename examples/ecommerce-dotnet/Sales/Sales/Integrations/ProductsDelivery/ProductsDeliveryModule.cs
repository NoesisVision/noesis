using MyCompany.ECommerce.Sales.Orders;

namespace MyCompany.ECommerce.Sales.Integrations.ProductsDelivery;

[Layer("Application")]
[Gateway]
internal interface ProductsDeliveryModule
{
    void AddDeliveryRequestFor(AllOrderDetails orderDetails);
}
