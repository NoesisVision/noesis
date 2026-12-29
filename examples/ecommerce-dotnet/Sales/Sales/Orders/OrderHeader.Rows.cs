using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.SalesChannels;
using NoesisVision.TechToolkit.Persistence;

namespace MyCompany.ECommerce.Sales.Orders;

internal sealed partial class OrderHeader
{
    [Layer("Adapters")]
    [Dto]
    public sealed record Rows(OrderHeaderRow Root, IReadOnlyList<OrderNoteRow> Notes) : AggregateRows<OrderId>
    {
        public OrderId Id => new(Root.Id);
        public int Version => Root.Version;

        public static Rows From(OrderHeader header, int version) => new(
            new OrderHeaderRow(
                header.Id.Value,
                header.ClientId.Value,
                header.SalesChannel.ToStoredName(),
                header.InvoicingDetails?.TaxId.Value,
                header.InvoicingDetails?.Name,
                version),
            [.. header._notes.Select(OrderNoteRow.From)]);

        public OrderHeader ToHeader()
        {
            var header = new OrderHeader(Id)
            {
                ClientId = new ClientId(Root.ClientId),
                SalesChannel = Root.SalesChannel.FromStoredName<SalesChannel>(),
                _invoicingDetails = Root.GetInvoicingDetails()
            };
            header._notes.AddRange(Notes.Select(note => note.ToNote()));
            return header;
        }
    }
}
