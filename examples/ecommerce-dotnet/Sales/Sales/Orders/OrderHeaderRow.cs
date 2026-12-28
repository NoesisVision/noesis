using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Adapters")]
[Dto]
public sealed record OrderHeaderRow(
    Guid Id,
    Guid ClientId,
    string SalesChannel,
    string? TaxId,
    string? InvoicedName,
    int Version);
