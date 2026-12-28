using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Orders;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Dto]
[IsNotSourceOfTruth]
internal sealed record OrderDetails(
    OrderId OrderId,
    ClientId ClientId,
    bool IsPlaced,
    ImmutableArray<OrderItemDto> Items)
{
    public static OrderDetails From(AllOrderDetails details) => new(
        details.Id,
        details.ClientId,
        details.IsPlaced,
        [.. details.Items.Select(OrderItemDto.From)]);
}
