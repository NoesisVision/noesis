namespace MyCompany.ECommerce.Sales.Products;

[Layer("Domain")]
[ValueObject]
internal readonly record struct ProductUnit(ProductId ProductId, AmountUnit Unit)
{
    public override string ToString() => $"{Unit} of product {ProductId}";
}
