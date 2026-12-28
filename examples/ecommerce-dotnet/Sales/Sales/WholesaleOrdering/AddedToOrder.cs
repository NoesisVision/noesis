using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Products;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Event]
internal sealed record AddedToOrder(
    OrderId OrderId,
    ProductId ProductId,
    int Amount,
    AmountUnit Unit) : OrderEvent;
