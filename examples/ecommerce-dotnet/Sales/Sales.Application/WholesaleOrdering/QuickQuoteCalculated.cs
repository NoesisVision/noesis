using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Event]
public readonly record struct QuickQuoteCalculated(Guid ClientId, QuoteDto Quote);
