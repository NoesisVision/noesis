using MyCompany.ECommerce.Sales.OnlineOrdering;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Adapters.OnlineOrdering;

[OutAdapter]
[ConnectsTo("SalesDB")]
public class SqlOrderDetailsFinder : OrderDetailsFinder
{
    public Task<OrderDetails> GetBy(Guid id) => throw new NotImplementedException();
}
