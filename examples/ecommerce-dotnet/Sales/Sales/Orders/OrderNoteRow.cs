using NodaTime;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Adapters")]
[Dto]
internal sealed record OrderNoteRow(Guid Id, Guid AuthorId, Instant AddedOn, Instant? ModifiedOn, string Text)
{
    public static OrderNoteRow From(OrderHeader.NoteAdded added) => new(
        added.NoteId.Value,
        added.AuthorId,
        added.AddedOn,
        ModifiedOn: null,
        added.Text);

    public OrderNote ToNote(OrderId orderId) => new(
        new OrderNoteId(Id),
        orderId,
        AuthorId,
        AddedOn,
        ModifiedOn,
        Text);
}
