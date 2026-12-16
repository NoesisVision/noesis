namespace NoesisVision.TechToolkit.Tests;

public class OutOfStock : Exception
{
    public OutOfStock(string product) : base($"{product} is out of stock.") { }

    protected OutOfStock() { }
}
