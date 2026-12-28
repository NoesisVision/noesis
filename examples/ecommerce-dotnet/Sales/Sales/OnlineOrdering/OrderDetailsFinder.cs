using MyCompany.ECommerce.Sales.Orders;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Application")]
[Repository]
internal interface OrderDetailsFinder
{
    Task<OrderDetails?> Find(OrderId id);
}
