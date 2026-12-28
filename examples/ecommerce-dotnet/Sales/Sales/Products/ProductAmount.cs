namespace MyCompany.ECommerce.Sales.Products;

[Layer("Domain")]
[ValueObject]
internal readonly record struct ProductAmount(ProductId ProductId, Amount Amount)
{
    public ProductUnit ProductUnit => new(ProductId, Amount.Unit);

    public static ProductAmount Of(ProductId productId, int value, AmountUnit unit) =>
        new(productId, new Amount(value, unit));

    public static ProductAmount operator +(ProductAmount x, ProductAmount y)
    {
        CheckProductId(x, y);
        return new ProductAmount(x.ProductId, x.Amount + y.Amount);
    }

    public static ProductAmount operator -(ProductAmount x, ProductAmount y)
    {
        CheckProductId(x, y);
        return new ProductAmount(x.ProductId, x.Amount - y.Amount);
    }

    private static void CheckProductId(ProductAmount x, ProductAmount y)
    {
        if (x.ProductId != y.ProductId)
            throw new UnfixableDomainError(
                "Amounts of different products cannot be added or subtracted.",
                code: "different-products");
    }
}
