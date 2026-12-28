using System.Collections.Concurrent;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.ExchangeRates;

namespace MyCompany.ECommerce.Sales.Specs.Support;

internal sealed class SampleExchangeRates : ExchangeRateProvider
{
    private readonly ConcurrentDictionary<Currency, decimal> _zlotysForOneUnit =
        new() { [Currency.EUR] = Sample.EuroRate.Value, [Currency.USD] = 4 };

    public void Set(Currency currency, decimal zlotysForOneUnit) => _zlotysForOneUnit[currency] = zlotysForOneUnit;

    public Task<ExchangeRate> GetFor(Currency currency) =>
        Task.FromResult(new ExchangeRate(currency, currency == Currency.PLN ? 1 : _zlotysForOneUnit[currency]));
}

internal static class ExchangeRateBehaviors
{
    public static readonly Behavior<(Currency, decimal), Nothing> ExchangeRateIs =
        Bdd.Behavior((SampleExchangeRates exchangeRates, Currency currency, decimal zlotysForOneUnit) =>
            exchangeRates.Set(currency, zlotysForOneUnit));
}
