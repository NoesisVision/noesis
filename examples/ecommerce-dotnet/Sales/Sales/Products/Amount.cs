using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit;

namespace MyCompany.ECommerce.Sales.Products;

[Layer("Domain")]
[ValueObject]
public readonly record struct Amount(int Value, AmountUnit Unit)
{
    public int Value { get; } = Value > 0
        ? Value
        : throw new DomainError("An amount is above zero.");

    public static Amount operator +(Amount x, Amount y)
    {
        CheckUnits(x, y);
        return new Amount(x.Value + y.Value, x.Unit);
    }

    public static Amount operator -(Amount x, Amount y)
    {
        CheckUnits(x, y);
        return new Amount(x.Value - y.Value, x.Unit);
    }

    private static void CheckUnits(Amount x, Amount y)
    {
        if (x.Unit != y.Unit)
            throw new DomainError($"Amounts in {x.Unit} and {y.Unit} cannot be added or subtracted.");
    }
}
