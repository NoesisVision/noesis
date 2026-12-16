using MyCompany.ECommerce.TechnicalStuff.Application;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Query]
public readonly record struct GetQuickQuote(
    Guid ClientId,
    Guid ProductId,
    int Amount,
    string UnitCode,
    string CurrencyCode) : Query;
