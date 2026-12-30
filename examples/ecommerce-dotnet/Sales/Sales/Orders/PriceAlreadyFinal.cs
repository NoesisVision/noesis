namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[ValueObject]
internal sealed class PriceAlreadyFinal() : OperationRefusedError(
    "The offer has a product whose price is final.",
    code: "price-already-final");
