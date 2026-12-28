using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Orders;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Event]
public readonly record struct OfferCalculated(OrderId OrderId, ImmutableArray<QuoteDto> Quotes);
