namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Adapters")]
[Dto]
internal sealed record OrderHeaderRow(
    Guid Id,
    Guid ClientId,
    string SalesChannel,
    string? TaxId,
    string? InvoicedName,
    int Version);
