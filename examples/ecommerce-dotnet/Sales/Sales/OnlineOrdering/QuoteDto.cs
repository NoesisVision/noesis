using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Application")]
[Dto]
public readonly record struct QuoteDto(
    Guid ProductId,
    int Amount,
    decimal Price,
    string CurrencyCode);
