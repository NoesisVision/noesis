using System.Collections.Immutable;
using MyCompany.ECommerce.TechnicalStuff.Application;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

public readonly record struct PriceCart(
    Guid ClientId,
    string Currency,
    ImmutableArray<CartItemDto> CartItems)
    : Command;
