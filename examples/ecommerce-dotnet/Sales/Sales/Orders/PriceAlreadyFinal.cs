namespace MyCompany.ECommerce.Sales.Orders;

/// <summary>The client confirms an offer without the products whose price is final.</summary>
[Layer("Domain")]
[ValueObject]
internal sealed class PriceAlreadyFinal() : FixableDomainError(
    "The offer has a product whose price is final.",
    code: "price-already-final");
