using System.Collections.Concurrent;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.ExchangeRates;
using NoesisVision.BddToolkit;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>Exchange rates a scenario sets; until then a round 4 PLN for 1 EUR, and for 1 USD.</summary>
public sealed class SampleExchangeRates : ExchangeRateProvider
{
    private readonly ConcurrentDictionary<Currency, decimal> _zlotysForOneUnit =
        new() { [Currency.EUR] = Sample.EuroRate.Value, [Currency.USD] = 4 };

    public void Set(Currency currency, decimal zlotysForOneUnit) => _zlotysForOneUnit[currency] = zlotysForOneUnit;

    public Task<ExchangeRate> GetFor(Currency currency) =>
        Task.FromResult(new ExchangeRate(currency, currency == Currency.PLN ? 1 : _zlotysForOneUnit[currency]));
}

/// <summary>Exchange rates, as a scenario run Via a driver reaches them.</summary>
public static class ExchangeRateBehaviors
{
    public static readonly Behavior<(Currency, decimal), Nothing> ExchangeRateIs =
        Bdd.Behavior((SampleExchangeRates exchangeRates, Currency currency, decimal zlotysForOneUnit) =>
            exchangeRates.Set(currency, zlotysForOneUnit));
}
