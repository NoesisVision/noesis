namespace NoesisVision.TechToolkit.Tests;

/// <summary>A refusal of the domain.</summary>
public class OutOfStock : Exception
{
    public OutOfStock(string product) : base($"{product} is out of stock.") { }

    protected OutOfStock() { }
}
