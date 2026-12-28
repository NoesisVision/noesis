using MyCompany.ECommerce.Sales.Commons;

namespace MyCompany.ECommerce.Sales.ExchangeRates;

[Layer("Adapters")]
[OutAdapter]
[ConnectsTo("Forex")]
internal sealed class ForexExchangeRateProvider : ExchangeRateProvider
{
    public Task<ExchangeRate> GetFor(Currency currency) => throw new NotImplementedException();
}
