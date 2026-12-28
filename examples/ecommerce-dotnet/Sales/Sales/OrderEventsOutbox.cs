namespace MyCompany.ECommerce.Sales;

[Layer("Application")]
[Publisher]
internal interface OrderEventsOutbox
{
    void Add(OrderEvent orderEvent);
}
