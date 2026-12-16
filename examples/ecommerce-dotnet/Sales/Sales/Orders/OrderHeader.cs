using MyCompany.ECommerce.Sales.Clients;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[Entity]
public class OrderHeader(
    OrderId id,
    ClientId clientId,
    InvoicingDetails? invoicingDetails,
    IEnumerable<OrderNote> notes)
{
    public OrderId Id { get; } = id;
    public ClientId ClientId { get; } = clientId;
    public InvoicingDetails? InvoicingDetails { get; set; } = invoicingDetails;
    public List<OrderNote> Notes { get; } = notes.ToList();
}
