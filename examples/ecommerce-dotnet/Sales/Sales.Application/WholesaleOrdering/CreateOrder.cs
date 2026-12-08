using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.TechnicalStuff.Application;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Command]
public readonly record struct CreateOrder(ClientId ClientId) : Command;
