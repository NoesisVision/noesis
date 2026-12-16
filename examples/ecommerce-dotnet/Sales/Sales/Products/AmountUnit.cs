using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Products;

[Layer("Domain")]
[ValueObject]
public enum AmountUnit
{
    Unit,
    Box,
    Palette
}