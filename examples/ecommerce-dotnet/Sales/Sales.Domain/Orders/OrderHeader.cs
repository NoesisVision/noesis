using MyCompany.ECommerce.Sales.Clients;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Orders;

[Entity]
public class OrderHeader
{
    public OrderId Id { get; init; }
    public ClientId ClientId { get; init; }
    public InvoicingDetails? InvoicingDetails { get; set; }
    public required List<OrderNote> Notes { get; init; }
}
