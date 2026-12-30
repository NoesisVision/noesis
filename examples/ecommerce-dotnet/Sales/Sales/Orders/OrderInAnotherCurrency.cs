namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[ValueObject]
internal sealed class OrderInAnotherCurrency() : OperationRefusedError(
    "The prices of an order are agreed in one currency.",
    code: "order-in-another-currency");
