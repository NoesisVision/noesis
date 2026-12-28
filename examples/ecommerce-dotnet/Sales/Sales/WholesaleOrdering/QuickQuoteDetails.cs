using MyCompany.ECommerce.Sales.Clients;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Dto]
internal sealed record QuickQuoteDetails(ClientId ClientId, QuoteDto Quote);
