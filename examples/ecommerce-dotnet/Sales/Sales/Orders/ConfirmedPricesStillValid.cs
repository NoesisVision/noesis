namespace MyCompany.ECommerce.Sales.Orders;

/// <summary>The client keeps the confirmed prices, or confirms new ones once those expire.</summary>
[Layer("Domain")]
[ValueObject]
internal sealed class ConfirmedPricesStillValid() : FixableDomainError(
    "The new prices cannot replace the confirmed ones, which are still valid.",
    code: "confirmed-prices-still-valid");
