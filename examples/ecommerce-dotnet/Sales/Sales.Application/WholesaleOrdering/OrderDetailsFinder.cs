using MyCompany.ECommerce.Sales.Orders;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Repository]
public interface OrderDetailsFinder
{
    Task<AllOrderDetails> GetBy(OrderId id);
}