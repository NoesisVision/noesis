using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using NoesisVision.TechToolkit.Persistence;

namespace MyCompany.ECommerce.Sales.Orders;

/// <summary>An order header as it is stored.</summary>
[Layer("Adapters")]
[Dto]
internal sealed record OrderHeaderRows(OrderHeaderRow Root, IReadOnlyList<OrderNoteRow> Notes) : AggregateRows<OrderId>
{
    public OrderId Id => new(Root.Id);
    public int Version => Root.Version;

    /// <summary>Must agree with how <see cref="OrderHeader"/> applies the same change; OrderHeaderRowsTests checks it.</summary>
    public static OrderHeaderRows Apply(OrderHeaderRows? rows, OrderHeader.StateChanged stateChange) => stateChange switch
    {
        OrderHeader.Created created => ToRows(created),
        _ when rows is null => throw new DesignError("A new order header starts with Created."),
        OrderHeader.InvoicingDetailsChanged changed => rows with { Root = WithInvoicing(rows.Root, changed.InvoicingDetails) },
        OrderHeader.NoteAdded added => rows with { Notes = [.. rows.Notes, ToRow(added)] },
        OrderHeader.NoteEdited edited => rows with
        {
            Notes = rows.Notes.ReplaceSingle(
                note => note.Id == edited.NoteId.Value,
                note => note with { Text = edited.Text, ModifiedOn = edited.ModifiedOn })
        },
        OrderHeader.NoteRemoved removed => rows with { Notes = [.. rows.Notes.Where(note => note.Id != removed.NoteId.Value)] },
    };

    private static OrderHeaderRows ToRows(OrderHeader.Created created)
    {
        var root = new OrderHeaderRow(
            created.Id.Value,
            created.ClientId.Value,
            created.SalesChannel.ToStoredName(),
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

    private static OrderNoteRow ToRow(OrderHeader.NoteAdded added) => new(
        added.NoteId.Value,
        added.AuthorId,
        added.AddedOn,
        ModifiedOn: null,
        added.Text);

    public OrderHeader ToHeader() => OrderHeader.RestoreFrom(
        Id,
        new ClientId(Root.ClientId),
        StoredNames.ToSalesChannel(Root.SalesChannel),
        ToInvoicingDetails(Root),
        Notes.Select(ToNote));

    private static InvoicingDetails? ToInvoicingDetails(OrderHeaderRow root)
    {
        if (root.TaxId is null)
            return null;

        var name = root.InvoicedName ?? throw new DesignError("Invoicing details have a name next to the tax id.");
        return new InvoicingDetails(new TaxId(root.TaxId), name);
    }

    private OrderNote ToNote(OrderNoteRow row) => new(
        new OrderNoteId(row.Id),
        Id,
        row.AuthorId,
        row.AddedOn,
        row.ModifiedOn,
        row.Text);
}
