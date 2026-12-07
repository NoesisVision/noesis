using MyCompany.ECommerce.TechnicalStuff.Application;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

public readonly record struct PlaceOrder(Guid OrderId) : Command;
