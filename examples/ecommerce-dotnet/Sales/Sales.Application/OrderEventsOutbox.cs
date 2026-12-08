using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales;

[Publisher]
public interface OrderEventsOutbox
{
    public void Add(OrderEvent orderEvent);
}