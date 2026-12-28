using MyCompany.ECommerce.Sales.Orders;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Dto]
internal sealed record OfferDetails(OrderId OrderId, ImmutableArray<QuoteDto> Quotes);
