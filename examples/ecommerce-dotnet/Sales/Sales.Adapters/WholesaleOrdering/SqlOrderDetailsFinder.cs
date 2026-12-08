using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.WholesaleOrdering;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Adapters.WholesaleOrdering;

[OutAdapter]
[ConnectsTo("SalesDB")]
public class SqlOrderDetailsFinder : OrderDetailsFinder
{
    public Task<AllOrderDetails> GetBy(OrderId id) => throw new NotImplementedException();
}
