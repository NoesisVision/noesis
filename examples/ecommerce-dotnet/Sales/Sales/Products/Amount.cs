namespace MyCompany.ECommerce.Sales.Products;

[Layer("Domain")]
[ValueObject]
internal readonly record struct Amount
{
    public int Value { get; }
    public AmountUnit Unit { get; }

    public Amount(int value, AmountUnit unit)
    {
        if (value <= 0)
            throw new AmountNotPositive();

        Value = value;
        Unit = unit;
    }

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
            throw new UnfixableDomainError(
                $"Amounts in {x.Unit} and {y.Unit} cannot be added or subtracted.",
                code: "different-units");
    }
}
