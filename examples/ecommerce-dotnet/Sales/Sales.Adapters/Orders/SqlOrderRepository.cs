using MyCompany.ECommerce.Sales.Orders;

namespace MyCompany.ECommerce.Sales.Adapters.Orders;

public class SqlOrderRepository : Order.Repository
{
    public Task<Order> GetBy(OrderId id) => throw new NotImplementedException();

    public Task Save(Order order) => throw new NotImplementedException();

    public Task<OrderHeader> GetHeaderBy(OrderId id) => throw new NotImplementedException();

    public Task Save(OrderHeader header) => throw new NotImplementedException();
}
