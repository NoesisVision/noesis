using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Products;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Event]
public readonly record struct AddedToOrder(
    OrderId OrderId,
    ProductId ProductId,
    int Amount,
    AmountUnit Unit) : OrderEvent;
