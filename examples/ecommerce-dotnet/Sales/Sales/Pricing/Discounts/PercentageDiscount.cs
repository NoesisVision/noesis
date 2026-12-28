using MyCompany.ECommerce.Sales.Commons;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Pricing.Discounts;

[Layer("Domain")]
[ValueObject]
public readonly record struct PercentageDiscount(Percentage Value) : PriceModifier
{
    public Money ApplyOn(Money price) => price * (Percentage.Of100() - Value);

    public override string ToString() => $"Discount of {Value}";
}
