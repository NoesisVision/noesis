using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Commons;

[Layer("Domain")]
[ValueObject]
public enum Currency
{
    PLN,
    USD,
    EUR
}
