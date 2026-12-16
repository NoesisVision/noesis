using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Orders;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Application")]
[Command]
public readonly record struct PlaceOrder(
    Guid ClientId,
    string CurrencyCode,
    ImmutableArray<QuoteDto> Quotes,
    InvoicingDetails InvoicingDetails)
    : Command;
