using MyCompany.ECommerce.Sales.Commons;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[ValueObject]
public readonly record struct InvoicingDetails(TaxId TaxId, string Name);
