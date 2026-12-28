namespace MyCompany.ECommerce.Sales.Pricing.PriceLists;

/// <summary>The client chooses another product or another unit of it.</summary>
[Layer("Domain")]
[ValueObject]
internal sealed class BasePriceMissing() : FixableDomainError(
    "A product has no base price in the requested unit.",
    code: "base-price-missing");
