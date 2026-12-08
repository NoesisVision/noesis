using MyCompany.ECommerce.Sales.OnlineOrdering;

namespace MyCompany.ECommerce.Sales.Adapters.OnlineOrdering;

public class SqlOrderDetailsFinder : OrderDetailsFinder
{
    public Task<OrderDetails> GetBy(Guid id) => throw new NotImplementedException();
}
