using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.SalesChannels;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Domain;

namespace MyCompany.ECommerce.Sales.Orders;

public partial class OrderHeader
{
    [Event]
    public readonly union StateChanged(Created, InvoicingDetailsChanged, NoteAdded, NoteEdited, NoteRemoved) : StateChange;

    [Event]
    public readonly record struct Created(
        OrderId Id,
        ClientId ClientId,
        SalesChannel SalesChannel,
        InvoicingDetails? InvoicingDetails);

    [Event]
    public readonly record struct InvoicingDetailsChanged(InvoicingDetails? InvoicingDetails);

    [Event]
    public readonly record struct NoteAdded(OrderNoteId NoteId, Guid AuthorId, string Text, DateTime AddedOn);

    [Event]
    public readonly record struct NoteEdited(OrderNoteId NoteId, string Text, DateTime ModifiedOn);

    [Event]
    public readonly record struct NoteRemoved(OrderNoteId NoteId);
}
