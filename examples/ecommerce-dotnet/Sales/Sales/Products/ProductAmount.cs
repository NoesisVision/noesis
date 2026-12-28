using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit;

namespace MyCompany.ECommerce.Sales.Products;

[Layer("Domain")]
[ValueObject]
public readonly record struct ProductAmount(ProductId ProductId, Amount Amount)
{
    public ProductUnit ProductUnit => new ProductUnit(ProductId, Amount.Unit);

    public static ProductAmount Of(ProductId productId, int value, AmountUnit unit) =>
        new(productId, new Amount(value, unit));

    public static ProductAmount operator +(ProductAmount x, ProductAmount y)
    {
        CheckProductId(x, y);
        return new(x.ProductId, x.Amount + y.Amount);
    }

    public static ProductAmount operator -(ProductAmount x, ProductAmount y)
    {
        CheckProductId(x, y);
        return new(x.ProductId, x.Amount - y.Amount);
    }

    private static void CheckProductId(ProductAmount x, ProductAmount y)
    {
        if (x.ProductId != y.ProductId)
            throw new DomainError("Amounts of different products cannot be added or subtracted.");
    }
}
