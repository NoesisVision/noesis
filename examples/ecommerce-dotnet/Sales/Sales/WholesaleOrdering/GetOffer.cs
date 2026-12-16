using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Query]
public readonly record struct GetOffer(Guid OrderId, string CurrencyCode) : Query;
