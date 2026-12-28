namespace MyCompany.ECommerce.Sales;

[Layer("Adapters")]
[OutAdapter]
[ConnectsTo("SalesDB")]
internal sealed class SqlOrderEventsOutbox : OrderEventsOutbox
{
    public void Add(OrderEvent orderEvent) => throw new NotImplementedException();
}
