namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[ValueObject]
internal sealed class OfferDoesNotMatchOrder() : OperationRefusedError(
    "The offer has a product or an amount that is not in the order.",
    code: "offer-does-not-match-order");
