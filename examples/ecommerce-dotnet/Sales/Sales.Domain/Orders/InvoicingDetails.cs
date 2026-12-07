using NoesisVision.Annotations.Domain.DDD;

namespace MyCompany.ECommerce.Sales.Orders;

[DddValueObject]
public readonly record struct InvoicingDetails(string TaxId, string Name);
