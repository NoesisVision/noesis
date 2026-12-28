using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.SalesChannels;

namespace MyCompany.ECommerce.Sales.Orders;

internal sealed partial class Order
{
    [Repository]
    public interface Repository
    {
        Task<(Order Order, ClientId ClientId)> GetWithClientBy(OrderId id, SalesChannel salesChannel);
        Task Save(Order order);
        Task<OrderHeader> GetHeaderBy(OrderId id, SalesChannel salesChannel);
        Task Save(OrderHeader header);
    }
}
