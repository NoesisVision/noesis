using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Repository]
public interface OrderDetailsFinder
{
    Task<OrderDetails> GetBy(Guid id);
}