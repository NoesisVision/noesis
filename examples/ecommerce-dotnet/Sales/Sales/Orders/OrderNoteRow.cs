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
    public static OrderNoteRow From(OrderNote note) => new(
        note.OrderId.Value,
        note.Id.Value,
        note.AuthorId,
        note.AddedOn,
        note.ModifiedOn,
        note.Text);

    public OrderNote ToNote() => new(
        new OrderNoteId(Id),
        new OrderId(OrderId),
        AuthorId,
        AddedOn,
        ModifiedOn,
        Text);
}
