using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.ExchangeRates;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Adapters.ExchangeRates;

[OutAdapter]
[ConnectsTo("Forex")]
public class ForexExchangeRateProvider : ExchangeRateProvider
{
    public Task<ExchangeRate> GetFor(Currency currency) => throw new NotImplementedException();
}
