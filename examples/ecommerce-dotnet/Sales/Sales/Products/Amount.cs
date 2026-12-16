using MyCompany.ECommerce.TechnicalStuff.Domain;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Products;

[Layer("Domain")]
[ValueObject]
public readonly record struct Amount(int Value, AmountUnit Unit)
{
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
        if (x.Unit != y.Unit) throw new DomainError();
    }
}