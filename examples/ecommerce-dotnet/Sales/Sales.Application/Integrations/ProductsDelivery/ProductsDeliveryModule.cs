using MyCompany.ECommerce.Sales.Orders;
using NoesisVision.Annotations.Domain;

namespace MyCompany.ECommerce.Sales.Integrations.ProductsDelivery;

[ExternalSystemIntegration("Products Delivery")]
public interface ProductsDeliveryModule
{
    void AddDeliveryRequestFor(AllOrderDetails orderDetails);
}
