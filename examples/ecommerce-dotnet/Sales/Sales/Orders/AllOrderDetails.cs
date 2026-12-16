using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[ValueObject]
[IsNotSourceOfTruth]
public record AllOrderDetails(
    OrderId Id,
    ClientId ClientId,
    Money MaxTotalCost,
    bool IsPlaced,
    ImmutableArray<OrderItemDetails> Items,
    InvoicingDetails? InvoicingDetails,
    ImmutableArray<OrderNote> Notes);
