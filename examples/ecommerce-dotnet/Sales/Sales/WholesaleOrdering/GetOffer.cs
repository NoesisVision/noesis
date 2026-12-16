using MyCompany.ECommerce.TechnicalStuff.Application;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Query]
public readonly record struct GetOffer(Guid OrderId, string CurrencyCode) : Query;
