using MyCompany.ECommerce.TechnicalStuff.Application;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

public readonly record struct GetOffer(Guid OrderId, string CurrencyCode) : Command;
