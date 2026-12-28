using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.SalesChannels;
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
        OrderHeader.Created created => new OrderHeaderRows(OrderHeaderRow.From(created), Notes: []),
        _ when rows is null => throw new DesignError("A new order header starts with Created."),
        OrderHeader.InvoicingDetailsChanged changed => rows with { Root = rows.Root.WithInvoicing(changed.InvoicingDetails) },
        OrderHeader.NoteAdded added => rows with { Notes = [.. rows.Notes, OrderNoteRow.From(rows.Id, added)] },
        OrderHeader.NoteEdited edited => rows with
        {
            Notes = rows.Notes.ReplaceSingle(
                note => note.Id == edited.NoteId.Value,
                note => note with { Text = edited.Text, ModifiedOn = edited.ModifiedOn })
        },
        OrderHeader.NoteRemoved removed => rows with { Notes = [.. rows.Notes.Where(note => note.Id != removed.NoteId.Value)] },
    };

    public OrderHeader ToHeader() => OrderHeader.RestoreFrom(
        Id,
        new ClientId(Root.ClientId),
        Root.SalesChannel.FromStoredName<SalesChannel>(),
        Root.GetInvoicingDetails(),
        Notes.Select(note => note.ToNote()));
}
