using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Orders;

[ValueObject]
public readonly record struct InvoicingDetails(string TaxId, string Name);
