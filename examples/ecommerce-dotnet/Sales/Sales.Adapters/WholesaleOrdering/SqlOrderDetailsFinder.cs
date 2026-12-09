using MyCompany.ECommerce.Sales.Orders;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[OutAdapter]
[ConnectsTo("SalesDB")]
public class SqlOrderDetailsFinder : OrderDetailsFinder
{
    public Task<AllOrderDetails> GetBy(OrderId id) => throw new NotImplementedException();
}
