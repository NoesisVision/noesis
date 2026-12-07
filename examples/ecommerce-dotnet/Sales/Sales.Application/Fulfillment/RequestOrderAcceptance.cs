using MyCompany.ECommerce.TechnicalStuff.Application;

namespace MyCompany.ECommerce.Sales.Fulfillment;

public readonly record struct RequestOrderAcceptance(Guid OrderId) : Command;
