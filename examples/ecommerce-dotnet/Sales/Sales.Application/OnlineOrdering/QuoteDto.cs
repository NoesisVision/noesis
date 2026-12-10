using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[ValueObject]
public readonly record struct QuoteDto(
    Guid ProductId,
    int Amount,
    decimal Price,
    string CurrencyCode);
