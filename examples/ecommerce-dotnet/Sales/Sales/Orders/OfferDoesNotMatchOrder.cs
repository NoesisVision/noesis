namespace MyCompany.ECommerce.Sales.Orders;

/// <summary>The client asks for a new offer for the order as it is now.</summary>
[Layer("Domain")]
[ValueObject]
internal sealed class OfferDoesNotMatchOrder() : FixableDomainError(
    "The offer has a product or an amount that is not in the order.",
    code: "offer-does-not-match-order");
