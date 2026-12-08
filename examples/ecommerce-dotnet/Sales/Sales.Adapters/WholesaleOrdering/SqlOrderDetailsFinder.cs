using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.WholesaleOrdering;

namespace MyCompany.ECommerce.Sales.Adapters.WholesaleOrdering;

public class SqlOrderDetailsFinder : OrderDetailsFinder
{
    public Task<AllOrderDetails> GetBy(OrderId id) => throw new NotImplementedException();
}
