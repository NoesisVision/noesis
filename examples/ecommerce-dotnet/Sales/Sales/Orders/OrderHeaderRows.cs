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
        OrderHeader.Created created => new OrderHeaderRows(
            WithInvoicing(
                new OrderHeaderRow(
                    created.Id.Value,
                    created.ClientId.Value,
                    created.SalesChannel.ToString(),
                    TaxId: null,
                    InvoicedName: null,
                    Version: 0),
                created.InvoicingDetails),
            Notes: []),
        _ when rows is null => throw new DesignError("A new order header starts with Created."),
        OrderHeader.InvoicingDetailsChanged changed => rows with { Root = WithInvoicing(rows.Root, changed.InvoicingDetails) },
        OrderHeader.NoteAdded added => rows with
        {
            Notes = [.. rows.Notes, new OrderNoteRow(added.NoteId.Value, added.AuthorId, added.AddedOn, ModifiedOn: null, added.Text)]
        },
        OrderHeader.NoteEdited edited => rows with
        {
            Notes = rows.Notes.ReplaceSingle(
                note => note.Id == edited.NoteId.Value,
                note => note with { Text = edited.Text, ModifiedOn = edited.ModifiedOn })
        },
        OrderHeader.NoteRemoved removed => rows with { Notes = [.. rows.Notes.Where(note => note.Id != removed.NoteId.Value)] },
    };

    private static OrderHeaderRow WithInvoicing(OrderHeaderRow root, InvoicingDetails? invoicingDetails) => root with
    {
        TaxId = invoicingDetails?.TaxId.Value,
        InvoicedName = invoicingDetails?.Name
    };

    public OrderHeader ToHeader() => OrderHeader.RestoreFrom(
        Id,
        new ClientId(Root.ClientId),
        Enum.Parse<SalesChannel>(Root.SalesChannel),
        Root.TaxId is null ? null : new InvoicingDetails(new TaxId(Root.TaxId), Root.InvoicedName!),
        Notes.Select(note => new OrderNote(new OrderNoteId(note.Id), Id, note.AuthorId, note.AddedOn, note.ModifiedOn, note.Text)));
}
