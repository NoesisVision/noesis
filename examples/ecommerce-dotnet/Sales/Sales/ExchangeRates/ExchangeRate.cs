using System.Globalization;
using MyCompany.ECommerce.Sales.Commons;

namespace MyCompany.ECommerce.Sales.ExchangeRates;

[Layer("Domain")]
[ValueObject]
[Definition("*An exchange rate is the amount of zlotys for one unit of another currency*, " +
            "as rates are usually quoted: about 4.3 PLN for 1 EUR.")]
internal readonly record struct ExchangeRate
{
    public Currency Currency { get; }
    public decimal Value { get; }

    public ExchangeRate(Currency currency, decimal value)
    {
        if (!IsValid(currency, value))
            throw new UnfixableDomainError(
                $"An exchange rate is above zero, and the rate of the zloty is 1, not {value} for {currency}.",
                code: "impossible-exchange-rate");

        Currency = currency;
        Value = value;
    }

    private static bool IsValid(Currency currency, decimal value)
    {
        if (currency == Currency.PLN)
            return value == 1;
        return value > 0;
    }

    public Money ConvertFromZlotys(Money price)
    {
        if (price.Currency != Currency.PLN)
            throw new UnfixableDomainError(
                $"Only a price in zlotys can be converted, not a price in {price.Currency}.",
                code: "price-not-in-zlotys");

        return new Money(price.Value / Value, Currency);
    }

    public override string ToString() =>
        $"{Value.ToString(CultureInfo.InvariantCulture)} {Currency.PLN}/{Currency}";
}
