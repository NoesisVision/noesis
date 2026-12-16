using System.Collections.Immutable;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Application")]
[Command]
public readonly record struct PriceCart(
    Guid ClientId,
    string Currency,
    ImmutableArray<CartItemDto> CartItems) : Command;
