using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.SalesChannels;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[ValueObject]
[IsNotSourceOfTruth]
internal sealed record AllOrderDetails(
    OrderId Id,
    ClientId ClientId,
    SalesChannel SalesChannel,
    Money MaxTotalCost,
    bool IsPlaced,
    ImmutableArray<OrderItemDetails> Items,
    InvoicingDetails? InvoicingDetails,
    ImmutableArray<OrderNote> Notes);
