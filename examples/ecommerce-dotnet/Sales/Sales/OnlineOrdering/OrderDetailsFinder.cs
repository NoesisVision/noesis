using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Application")]
[Repository]
public interface OrderDetailsFinder
{
    Task<OrderDetails> GetBy(Guid id);
}