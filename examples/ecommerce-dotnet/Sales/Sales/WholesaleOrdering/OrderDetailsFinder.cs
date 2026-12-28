using MyCompany.ECommerce.Sales.Orders;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Repository]
internal interface OrderDetailsFinder
{
    Task<AllOrderDetails?> Find(OrderId id);
}
