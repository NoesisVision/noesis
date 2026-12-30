using MyCompany.ECommerce.Sales.Commons;
using NoesisVision.TechToolkit.Persistence.PostgreSql;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Adapters")]
[Dto]
[Table("order_headers")]
internal sealed partial record OrderHeaderRow(
    Guid Id,
    Guid ClientId,
    string SalesChannel,
    string? TaxId,
    string? InvoicedName,
    int Version)
{
    public InvoicingDetails? GetInvoicingDetails()
    {
        if (TaxId is null)
            return null;

        var name = InvoicedName ?? throw new CorruptedDataError("Invoicing details have a tax id but no name.");
        return new InvoicingDetails(new TaxId(TaxId), name);
    }
}
