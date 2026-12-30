namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[ValueObject]
internal sealed class PricesNotConfirmed() : OperationRefusedError(
    "Every product of a placed order needs a confirmed price that is still valid.",
    code: "prices-not-confirmed");
