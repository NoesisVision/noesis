using MyCompany.ECommerce.Sales.Clients;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Event]
internal sealed record QuickQuoteCalculated(ClientId ClientId, QuoteDto Quote);
