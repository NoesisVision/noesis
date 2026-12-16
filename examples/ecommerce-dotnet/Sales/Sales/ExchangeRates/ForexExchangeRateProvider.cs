using MyCompany.ECommerce.Sales.Commons;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.ExchangeRates;

[Layer("Adapters")]
[OutAdapter]
[ConnectsTo("Forex")]
public class ForexExchangeRateProvider : ExchangeRateProvider
{
    public Task<ExchangeRate> GetFor(Currency currency) => throw new NotImplementedException();
}
