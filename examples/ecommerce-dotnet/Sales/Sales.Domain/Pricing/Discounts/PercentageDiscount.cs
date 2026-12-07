using MyCompany.ECommerce.Sales.Commons;
using NoesisVision.Annotations.Domain.DDD;

namespace MyCompany.ECommerce.Sales.Pricing.Discounts;

[DddValueObject]
public readonly record struct PercentageDiscount(Percentage Value) : PriceModifier
{
    public Money ApplyOn(Money price) => price * (Percentage.Of100 - Value);

    public override string ToString() => $"Discount of {Value}";
}
