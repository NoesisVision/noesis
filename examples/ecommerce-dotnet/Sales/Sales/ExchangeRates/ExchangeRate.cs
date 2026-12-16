using System.Globalization;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.TechnicalStuff.Domain;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.ExchangeRates;

[Layer("Domain")]
[ValueObject]
public readonly record struct ExchangeRate(Currency Currency, decimal Value) : PriceModifier
{
    public Money ApplyOn(Money price)
    {
        if (price.Currency != Currency.PLN) throw new DomainError();
        return new Money(price.Value * Value, Currency);
    }

    public static Money operator *(Money money, ExchangeRate exchangeRate) => exchangeRate.ApplyOn(money);

    public override string ToString() =>
        $"{Value.ToString(CultureInfo.InvariantCulture)} {Currency}/{Currency.PLN}";
}
