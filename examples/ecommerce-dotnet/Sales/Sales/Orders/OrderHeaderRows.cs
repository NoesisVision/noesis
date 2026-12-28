using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.SalesChannels;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit;
using NoesisVision.TechToolkit.Persistence;

namespace MyCompany.ECommerce.Sales.Orders;

/// <summary>An order header as it is stored.</summary>
[Layer("Adapters")]
[Dto]
public sealed record OrderHeaderRows(OrderHeaderRow Root, IReadOnlyList<OrderNoteRow> Notes) : AggregateRows<OrderId>
{
    public OrderId Id => new(Root.Id);
    public int Version => Root.Version;

    /// <summary>Must agree with how <see cref="OrderHeader"/> applies the same change; OrderHeaderRowsTests checks it.</summary>
    public static OrderHeaderRows Apply(OrderHeaderRows? rows, OrderHeader.StateChanged stateChange) => stateChange switch
    {
        OrderHeader.Created created => RowsOf(created),
        _ when rows is null => throw new DesignError("A new order header starts with Created."),
        OrderHeader.InvoicingDetailsChanged changed => rows with { Root = WithInvoicing(rows.Root, changed.InvoicingDetails) },
        OrderHeader.NoteAdded added => rows with { Notes = [.. rows.Notes, RowOf(added)] },
        OrderHeader.NoteEdited edited => rows with
        {
            Notes = rows.Notes.ReplaceSingle(
                note => note.Id == edited.NoteId.Value,
                note => note with { Text = edited.Text, ModifiedOn = edited.ModifiedOn })
        },
        OrderHeader.NoteRemoved removed => rows with { Notes = [.. rows.Notes.Where(note => note.Id != removed.NoteId.Value)] },
    };

    private static OrderHeaderRows RowsOf(OrderHeader.Created created)
    {
        var root = new OrderHeaderRow(
            created.Id.Value,
            created.ClientId.Value,
            created.SalesChannel.ToString(),
            created.InvoicingDetails?.TaxId.Value,
            created.InvoicingDetails?.Name,
            Version: 0);
        return new OrderHeaderRows(root, Notes: []);
    }

    private static OrderHeaderRow WithInvoicing(OrderHeaderRow root, InvoicingDetails? invoicingDetails) => root with
    {
        TaxId = invoicingDetails?.TaxId.Value,
        InvoicedName = invoicingDetails?.Name
    };

    private static OrderNoteRow RowOf(OrderHeader.NoteAdded added) => new(
        added.NoteId.Value,
        added.AuthorId,
        added.AddedOn,
        ModifiedOn: null,
        added.Text);

    public OrderHeader ToHeader() => OrderHeader.RestoreFrom(
        Id,
        new ClientId(Root.ClientId),
        Enum.Parse<SalesChannel>(Root.SalesChannel),
        Root.TaxId is null ? null : new InvoicingDetails(new TaxId(Root.TaxId), Root.InvoicedName!),
        Notes.Select(ToNote));

    private OrderNote ToNote(OrderNoteRow row) => new(
        new OrderNoteId(row.Id),
        Id,
        row.AuthorId,
        row.AddedOn,
        row.ModifiedOn,
        row.Text);
}
