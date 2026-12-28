namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[ValueObject]
internal sealed class MaximumTotalCostExceeded(string message) : FixableDomainError(message, code: "maximum-total-cost-exceeded");
