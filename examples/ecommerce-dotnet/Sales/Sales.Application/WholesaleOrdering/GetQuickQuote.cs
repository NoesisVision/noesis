using MyCompany.ECommerce.TechnicalStuff.Application;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

public readonly record struct GetQuickQuote(
    Guid ClientId,
    Guid ProductId,
    int Amount,
    string UnitCode,
    string CurrencyCode)
    : Command;
