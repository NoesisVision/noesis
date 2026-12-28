namespace MyCompany.ECommerce.Sales.Orders;

/// <summary>The client asks for a new offer and confirms it before placing the order again.</summary>
[Layer("Domain")]
[ValueObject]
internal sealed class PricesNotConfirmed() : FixableDomainError(
    "Every product of a placed order needs a confirmed price that is still valid.",
    code: "prices-not-confirmed");
