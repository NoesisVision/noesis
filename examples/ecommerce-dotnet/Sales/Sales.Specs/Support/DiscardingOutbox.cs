namespace MyCompany.ECommerce.Sales.Specs.Support;

internal sealed class DiscardingOutbox : OrderEventsOutbox
{
    public void Add(OrderEvent orderEvent)
    {
    }
}
