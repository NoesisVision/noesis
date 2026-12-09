using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[OutAdapter]
[ConnectsTo("SalesDB")]
public class SqlOrderDetailsFinder : OrderDetailsFinder
{
    public Task<OrderDetails> GetBy(Guid id) => throw new NotImplementedException();
}
