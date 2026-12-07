using System.Collections.Immutable;
using MyCompany.ECommerce.TechnicalStuff.Application;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

public readonly record struct ConfirmOffer(
    Guid OrderId,
    string CurrencyCode,
    ImmutableArray<QuoteDto> Quotes)
    : Command;
