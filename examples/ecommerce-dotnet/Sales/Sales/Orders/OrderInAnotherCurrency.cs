namespace MyCompany.ECommerce.Sales.Orders;

/// <summary>The client asks for an offer in the currency of the prices confirmed before.</summary>
[Layer("Domain")]
[ValueObject]
internal sealed class OrderInAnotherCurrency() : FixableDomainError(
    "The prices of an order are agreed in one currency.",
    code: "order-in-another-currency");
