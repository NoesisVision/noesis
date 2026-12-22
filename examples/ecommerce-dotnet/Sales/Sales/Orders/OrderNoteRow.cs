using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Adapters")]
[Dto]
public sealed record OrderNoteRow(Guid Id, Guid AuthorId, DateTime AddedOn, DateTime? ModifiedOn, string Text);
