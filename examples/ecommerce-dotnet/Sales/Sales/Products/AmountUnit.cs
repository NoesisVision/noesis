namespace MyCompany.ECommerce.Sales.Products;

[Layer("Domain")]
[ValueObject]
internal enum AmountUnit
{
    [StoredAs("Unit")] Unit,
    [StoredAs("Box")] Box,
    [StoredAs("Pallet")] Pallet
}
