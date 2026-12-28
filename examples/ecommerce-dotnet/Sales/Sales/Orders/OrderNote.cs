using NodaTime;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[Entity]
internal sealed class OrderNote
{
    public OrderNoteId Id { get; }
    public OrderId OrderId { get; }
    public Guid AuthorId { get; }
    public Instant AddedOn { get; }
    public Instant? ModifiedOn { get; private set; }
    public string Text { get; private set; }

    public OrderNote(
        OrderNoteId id,
        OrderId orderId,
        Guid authorId,
        Instant addedOn,
        Instant? modifiedOn,
        string text)
    {
        Id = id;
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

    internal void Edit(string text, Instant now)
    {
        Text = text;
        ModifiedOn = now;
    }
}
