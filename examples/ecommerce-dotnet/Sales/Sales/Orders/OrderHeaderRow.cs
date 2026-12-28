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
    public static OrderHeaderRow From(OrderHeader.Created created) => new(
        created.Id.Value,
        created.ClientId.Value,
        created.SalesChannel.ToStoredName(),
        created.InvoicingDetails?.TaxId.Value,
        created.InvoicingDetails?.Name,
        Version: 0);

    public OrderHeaderRow WithInvoicing(InvoicingDetails? invoicingDetails) => this with
    {
        TaxId = invoicingDetails?.TaxId.Value,
        InvoicedName = invoicingDetails?.Name
    };

    public InvoicingDetails? GetInvoicingDetails()
    {
        if (TaxId is null)
            return null;

        var name = InvoicedName ?? throw new DesignError("Invoicing details have a name next to the tax id.");
        return new InvoicingDetails(new TaxId(TaxId), name);
    }
}
