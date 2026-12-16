using System.Collections.Immutable;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Command]
public readonly record struct ConfirmOffer(
    Guid OrderId,
    string CurrencyCode,
    ImmutableArray<QuoteDto> Quotes) : Command;
