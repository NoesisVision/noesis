namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

public readonly record struct QuoteDto(
    Guid ProductId,
    int Amount,
    string UnitCode,
    decimal Price,
    string CurrencyCode);
