using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.TechnicalStuff.Application;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Application")]
[Command]
public readonly record struct PlaceOrder(
    Guid ClientId,
    string CurrencyCode,
    ImmutableArray<QuoteDto> Quotes,
    InvoicingDetails InvoicingDetails)
    : Command;
