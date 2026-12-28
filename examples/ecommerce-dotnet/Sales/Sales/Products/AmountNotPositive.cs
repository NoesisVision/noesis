namespace MyCompany.ECommerce.Sales.Products;

/// <summary>The client gives an amount above zero.</summary>
[Layer("Domain")]
[ValueObject]
internal sealed class AmountNotPositive() : FixableDomainError(
    "An amount is above zero.",
    code: "amount-not-positive");
