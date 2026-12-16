using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Dto]
public readonly record struct QuoteDto(
    Guid ProductId,
    int Amount,
    string UnitCode,
    decimal Price,
    string CurrencyCode);
