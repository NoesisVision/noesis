using MyCompany.ECommerce.Sales.Orders;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Event]
internal sealed record OfferCalculated(OrderId OrderId, ImmutableArray<QuoteDto> Quotes);
