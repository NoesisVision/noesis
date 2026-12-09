using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales;

[OutAdapter]
[ConnectsTo("SalesDB")]
public class SqlOrderEventsOutbox : OrderEventsOutbox
{
    public void Add(OrderEvent orderEvent) => throw new NotImplementedException();
}
