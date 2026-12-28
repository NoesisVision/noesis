using System.Diagnostics.Contracts;
using MyCompany.ECommerce.Sales.Commons;

namespace MyCompany.ECommerce.Sales.Pricing;

[Layer("Domain")]
internal interface PriceModifier
{
    [Pure]
    Money ApplyOn(Money price);
}
