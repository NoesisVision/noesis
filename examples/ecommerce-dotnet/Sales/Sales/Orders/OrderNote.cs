using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[Entity]
public class OrderNote(
    OrderNoteId id,
    OrderId orderId,
    Guid authorId,
    DateTime addedOn,
    DateTime? modifiedOn,
    string text)
{
    public OrderNoteId Id { get; } = id;
    public OrderId OrderId { get; } = orderId;
    public Guid AuthorId { get; } = authorId;
    public DateTime AddedOn { get; } = addedOn;
    public DateTime? ModifiedOn { get; set; } = modifiedOn;
    public string Text { get; set; } = text;
}
