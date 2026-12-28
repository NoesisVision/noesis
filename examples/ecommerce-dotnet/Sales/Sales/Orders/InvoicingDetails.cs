using MyCompany.ECommerce.Sales.Commons;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[ValueObject]
internal readonly record struct InvoicingDetails(TaxId TaxId, string Name);
