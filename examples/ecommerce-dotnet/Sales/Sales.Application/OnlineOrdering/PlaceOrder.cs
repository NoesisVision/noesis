using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.TechnicalStuff.Application;
using NoesisVision.Annotations.Domain;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[PublicContract]
[Command]
public readonly record struct PlaceOrder(
    Guid ClientId,
    string CurrencyCode,
    ImmutableArray<QuoteDto> Quotes,
    InvoicingDetails InvoicingDetails)
    : Command;
