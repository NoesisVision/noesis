using System.Collections.Immutable;
using MyCompany.ECommerce.TechnicalStuff.Application;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Application")]
[Command]
public readonly record struct PriceCart(
    Guid ClientId,
    string Currency,
    ImmutableArray<CartItemDto> CartItems) : Command;
