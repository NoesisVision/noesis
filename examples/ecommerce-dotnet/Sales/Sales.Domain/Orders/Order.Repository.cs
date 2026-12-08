using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Orders;

public partial class Order
{
    [Repository]
    public interface Repository
    {
        Task<Order> GetBy(OrderId id);
        Task Save(Order order);
        Task<OrderHeader> GetHeaderBy(OrderId id);
        Task Save(OrderHeader header);
    }
}