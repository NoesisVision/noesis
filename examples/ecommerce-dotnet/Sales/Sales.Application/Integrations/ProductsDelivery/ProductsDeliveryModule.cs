using MyCompany.ECommerce.Sales.Orders;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Integrations.ProductsDelivery;

[Gateway]
public interface ProductsDeliveryModule
{
    void AddDeliveryRequestFor(AllOrderDetails orderDetails);
}
