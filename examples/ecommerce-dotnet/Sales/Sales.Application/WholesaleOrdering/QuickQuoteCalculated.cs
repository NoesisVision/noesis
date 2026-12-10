using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[ValueObject]
public readonly record struct QuickQuoteCalculated(Guid ClientId, QuoteDto Quote);
