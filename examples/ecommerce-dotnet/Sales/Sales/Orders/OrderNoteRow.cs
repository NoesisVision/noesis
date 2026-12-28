using NodaTime;
using NoesisVision.TechToolkit.Persistence.PostgreSql;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Adapters")]
[Dto]
[Table("order_notes")]
internal sealed partial record OrderNoteRow(
    Guid OrderId,
    Guid Id,
    Guid AuthorId,
    Instant AddedOn,
    Instant? ModifiedOn,
    string Text)
{
    public static OrderNoteRow From(OrderId orderId, OrderHeader.NoteAdded added) => new(
        orderId.Value,
        added.NoteId.Value,
        added.AuthorId,
        added.AddedOn,
        ModifiedOn: null,
        added.Text);

    public OrderNote ToNote() => new(
        new OrderNoteId(Id),
        new OrderId(OrderId),
        AuthorId,
        AddedOn,
        ModifiedOn,
        Text);
}
