namespace MyCompany.ECommerce.Sales.Products;

[Layer("Domain")]
[ValueObject]
internal sealed class AmountNotPositive() : FixableDomainError(
    "An amount is above zero.",
    code: "amount-not-positive");
