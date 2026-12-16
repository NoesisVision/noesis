using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Application")]
[Dto]
public readonly record struct CartItemDto(Guid ProductId, int Amount);
