namespace NoesisVision.TechToolkit.Tests;

public sealed class Stock(params string[] products)
{
    public bool Has(string product) => products.Contains(product);
}
