using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Orders;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Dto]
[IsNotSourceOfTruth]
public readonly record struct OrderDetails(
    OrderId OrderId,
    ClientId ClientId,
    bool IsPlaced,
    ImmutableArray<OrderItemDto> Items);
