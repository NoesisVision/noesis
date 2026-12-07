namespace MyCompany.ECommerce.Sales.OnlineOrdering;

public readonly record struct QuoteDto(
    Guid ProductId,
    int Amount,
    decimal Price,
    string CurrencyCode);
