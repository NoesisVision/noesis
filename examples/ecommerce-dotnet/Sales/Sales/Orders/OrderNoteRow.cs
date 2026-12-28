using NodaTime;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Adapters")]
[Dto]
internal sealed record OrderNoteRow(Guid Id, Guid AuthorId, Instant AddedOn, Instant? ModifiedOn, string Text);
