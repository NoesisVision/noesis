using MyCompany.ECommerce.Sales.Clients;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Event]
public readonly record struct QuickQuoteCalculated(ClientId ClientId, QuoteDto Quote);
