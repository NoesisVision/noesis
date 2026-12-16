using MyCompany.ECommerce.Sales.Commons;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Pricing.Discounts;

[Layer("Domain")]
[ValueObject]
public readonly union Discount(PercentageDiscount, ValueDiscount) : PriceModifier
{
    public Money ApplyOn(Money price) => this switch
    {
        PercentageDiscount percentage => percentage.ApplyOn(price),
        ValueDiscount value => value.ApplyOn(price),
    };

    public override string ToString() => this switch
    {
        PercentageDiscount percentage => percentage.ToString(),
        ValueDiscount value => value.ToString(),
    };
}
