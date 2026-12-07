namespace MyCompany.ECommerce.Sales.OnlineOrdering;

public readonly record struct CartItemDto(Guid ProductId, int Amount);
