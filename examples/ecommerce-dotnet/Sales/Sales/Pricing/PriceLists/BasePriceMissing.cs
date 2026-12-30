namespace MyCompany.ECommerce.Sales.Pricing.PriceLists;

[Layer("Domain")]
[ValueObject]
internal sealed class BasePriceMissing() : OperationRefusedError(
    "A product has no base price in the requested unit.",
    code: "base-price-missing");
