namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

public readonly record struct QuickQuoteCalculated(Guid ClientId, QuoteDto Quote);
