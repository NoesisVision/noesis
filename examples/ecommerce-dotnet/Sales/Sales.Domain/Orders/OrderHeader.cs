using MyCompany.ECommerce.Sales.Clients;
using NoesisVision.Annotations.Domain.DDD;

namespace MyCompany.ECommerce.Sales.Orders;

[DddEntity]
public class OrderHeader
{
    public OrderId Id { get; init; }
    public ClientId ClientId { get; init; }
    public InvoicingDetails? InvoicingDetails { get; set; }
    public required List<OrderNote> Notes { get; init; }
}
