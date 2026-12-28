using MyCompany.ECommerce.Sales.Commons;

namespace MyCompany.ECommerce.Sales.Pricing.Discounts;

[Layer("Domain")]
[ValueObject]
internal readonly record struct ValueDiscount(Money Value) : PriceModifier
{
    public Money ApplyOn(Money price) => Money.Max(price - Value, Money.Zero(price.Currency));

    public override string ToString() => $"Discount of {Value}";
}
