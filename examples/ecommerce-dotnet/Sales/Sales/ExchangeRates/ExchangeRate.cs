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
    public decimal Value { get; } = IsValid(Currency, Value)
        ? Value
        : throw new DomainError("An exchange rate is above zero, and the rate of the zloty is 1.");

    public Money ConvertFromZlotys(Money price)
    {
        if (price.Currency != Currency.PLN)
            throw new DomainError($"Only a price in zlotys can be converted, not a price in {price.Currency}.");

        return new Money(price.Value / Value, Currency);
    }

    private static bool IsValid(Currency currency, decimal value)
    {
        if (currency == Currency.PLN)
            return value == 1;
        return value > 0;
    }

    public override string ToString() =>
        $"{Value.ToString(CultureInfo.InvariantCulture)} {Currency.PLN}/{Currency}";
}
