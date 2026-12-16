using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Query]
public readonly record struct GetQuickQuote(
    Guid ClientId,
    Guid ProductId,
    int Amount,
    string UnitCode,
    string CurrencyCode) : Query;
