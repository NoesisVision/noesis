using MyCompany.ECommerce.Sales.Orders;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Event]
internal sealed record OfferConfirmed(
    OrderId OrderId,
    ImmutableArray<QuoteDto> Quotes) : OrderEvent;
