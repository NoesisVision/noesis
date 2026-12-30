namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[ValueObject]
internal sealed class ConfirmedPricesStillValid() : OperationRefusedError(
    "The new prices cannot replace the confirmed ones, which are still valid.",
    code: "confirmed-prices-still-valid");
