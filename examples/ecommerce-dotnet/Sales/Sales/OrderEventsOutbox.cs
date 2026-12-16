using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales;

[Layer("Application")]
[Publisher]
public interface OrderEventsOutbox
{
    public void Add(OrderEvent orderEvent);
}