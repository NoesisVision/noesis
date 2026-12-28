namespace MyCompany.ECommerce.Sales.Products;

[Layer("Domain")]
[ValueObject]
internal enum AmountUnit
{
    Unit,
    Box,
    Pallet
}
