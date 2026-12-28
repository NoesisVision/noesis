using MyCompany.ECommerce.Sales.Orders;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Repository]
public interface OrderDetailsFinder
{
    Task<AllOrderDetails?> Find(OrderId id);
}
