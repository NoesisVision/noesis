using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.ExchangeRates;

namespace MyCompany.ECommerce.Sales.Adapters.ExchangeRates;

public class ForexExchangeRateProvider : ExchangeRateProvider
{
    public Task<ExchangeRate> GetFor(Currency currency) => throw new NotImplementedException();
}
