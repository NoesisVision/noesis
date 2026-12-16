using System.Collections.Immutable;
using MyCompany.ECommerce.TechnicalStuff.Application;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Command]
public readonly record struct ConfirmOffer(
    Guid OrderId,
    string CurrencyCode,
    ImmutableArray<QuoteDto> Quotes) : Command;
