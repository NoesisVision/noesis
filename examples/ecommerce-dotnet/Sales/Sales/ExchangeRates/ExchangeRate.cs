using System.Globalization;
using MyCompany.ECommerce.Sales.Commons;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit;

namespace MyCompany.ECommerce.Sales.ExchangeRates;

[Layer("Domain")]
[ValueObject]
[Definition("*An exchange rate is the amount of zlotys for one unit of another currency*, " +
            "as rates are usually quoted: about 4.3 PLN for 1 EUR.")]
public readonly record struct ExchangeRate(Currency Currency, decimal Value)
{
    public decimal Value { get; } =
        Value > 0 && (Currency != Currency.PLN || Value == 1) ? Value : throw new DomainError();

    public Money ConvertFromZlotys(Money price)
    {
        if (price.Currency != Currency.PLN) throw new DomainError();
        return new Money(price.Value / Value, Currency);
    }

    public override string ToString() =>
        $"{Value.ToString(CultureInfo.InvariantCulture)} {Currency.PLN}/{Currency}";
}
