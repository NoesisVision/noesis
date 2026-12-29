using System.Globalization;
using NoesisVision.TechToolkit.Domain;

namespace MyCompany.ECommerce.Sales.Commons;

[Layer("Domain")]
[ValueObject]
internal readonly record struct Percentage(int Value) : ValueObject<int>
{
    public decimal Fraction => (decimal)Value / 100;

    public static Percentage Of0() => new(0);
    public static Percentage Of100() => new(100);

    public static bool TryParse(string? text, out Percentage percentage) =>
        ValueObjects.TryParse<Percentage, int>(text, out percentage);

    public static Percentage operator +(Percentage x, Percentage y) => new(x.Value + y.Value);
    public static Percentage operator -(Percentage x, Percentage y) => new(x.Value - y.Value);

    public static bool operator >(Percentage x, Percentage y) => x.Value > y.Value;
    public static bool operator <(Percentage x, Percentage y) => x.Value < y.Value;
    public static bool operator >=(Percentage x, Percentage y) => x.Value >= y.Value;
    public static bool operator <=(Percentage x, Percentage y) => x.Value <= y.Value;

    public override string ToString() => $"{Value.ToString(CultureInfo.InvariantCulture)}%";
}
