using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[ValueObject]
public readonly record struct CartItemDto(Guid ProductId, int Amount);
