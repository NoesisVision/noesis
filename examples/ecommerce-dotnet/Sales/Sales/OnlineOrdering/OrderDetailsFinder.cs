using MyCompany.ECommerce.Sales.Orders;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Application")]
[Repository]
public interface OrderDetailsFinder
{
    Task<OrderDetails?> Find(OrderId id);
}
