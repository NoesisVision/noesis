using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.ExchangeRates;

namespace MyCompany.ECommerce.Sales.Specs.Support;

internal sealed class NoExchange : ExchangeRateProvider
{
    public Task<ExchangeRate> GetFor(Currency currency) => Task.FromResult(new ExchangeRate(currency, 1));
}
