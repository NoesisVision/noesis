using MyCompany.ECommerce.Sales.Commons;
using NoesisVision.Annotations.Domain.DDD;

namespace MyCompany.ECommerce.Sales.Pricing.Discounts;

[DddValueObject]
public readonly record struct ValueDiscount(Money Value) : PriceModifier
{
    public Money ApplyOn(Money price) => Money.Max(price - Value, Money.Zero(price.Currency));

    public override string ToString() => $"Discount of {Value}";
}
