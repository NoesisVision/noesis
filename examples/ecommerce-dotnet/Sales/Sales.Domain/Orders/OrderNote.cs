using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Orders;

[Entity]
public class OrderNote
{
    public OrderNoteId Id { get; init; }
    public OrderId OrderId { get; init; }
    public Guid AuthorId { get; init; }
    public DateTime AddedOn { get; init; }
    public DateTime? ModifiedOn { get; set; }
    public required string Text { get; set; }
}
