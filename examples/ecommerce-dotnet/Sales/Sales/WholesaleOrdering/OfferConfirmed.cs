using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Orders;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Event]
public readonly record struct OfferConfirmed(
    OrderId OrderId,
    ImmutableArray<QuoteDto> Quotes) : OrderEvent;
