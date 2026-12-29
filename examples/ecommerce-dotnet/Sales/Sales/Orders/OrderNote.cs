using NodaTime;
using NoesisVision.TechToolkit.Domain;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[Entity]
internal sealed class OrderNote : Entity<OrderNoteId>
{
    public OrderId OrderId { get; }
    public Guid AuthorId { get; }
    public Instant AddedOn { get; }
    public Instant? ModifiedOn { get; }
    public string Text { get; }

    public OrderNote(
        OrderNoteId id,
        OrderId orderId,
        Guid authorId,
        Instant addedOn,
        Instant? modifiedOn,
        string text)
        : base(id)
    {
        OrderId = orderId;
        AuthorId = authorId;
        AddedOn = addedOn;
        ModifiedOn = modifiedOn;
        Text = text;
    }

    public static OrderNote From(OrderId orderId, OrderHeader.NoteAdded added) => new(
        added.NoteId,
        orderId,
        added.AuthorId,
        added.AddedOn,
        modifiedOn: null,
        added.Text);

    public OrderNote WithText(string text, Instant modifiedOn) => new(Id, OrderId, AuthorId, AddedOn, modifiedOn, text);
}
