using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.SalesChannels;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[ValueObject]
[IsNotSourceOfTruth]
public record AllOrderDetails(
    OrderId Id,
    ClientId ClientId,
    SalesChannel SalesChannel,
    Money MaxTotalCost,
    bool IsPlaced,
    ImmutableArray<OrderItemDetails> Items,
    InvoicingDetails? InvoicingDetails,
    ImmutableArray<OrderNote> Notes);
