using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.SalesChannels;
using NodaTime;
using NoesisVision.TechToolkit.Domain;

namespace MyCompany.ECommerce.Sales.Orders;

internal sealed partial class OrderHeader
{
    [Event]
    public readonly union StateChanged(Created, InvoicingDetailsChanged, NoteAdded, NoteEdited, NoteRemoved) : StateChange;

    [Event]
    public sealed record Created(
        OrderId Id,
        ClientId ClientId,
        SalesChannel SalesChannel,
        InvoicingDetails? InvoicingDetails);

    [Event]
    public sealed record InvoicingDetailsChanged(InvoicingDetails? InvoicingDetails);

    [Event]
    public sealed record NoteAdded(OrderNoteId NoteId, Guid AuthorId, string Text, Instant AddedOn);

    [Event]
    public sealed record NoteEdited(OrderNoteId NoteId, string Text, Instant ModifiedOn);

    [Event]
    public sealed record NoteRemoved(OrderNoteId NoteId);
}
