using MyCompany.ECommerce.Sales.Commons;

namespace MyCompany.ECommerce.Sales.ExchangeRates;

[Layer("Domain")]
[Gateway]
internal interface ExchangeRateProvider
{
    Task<ExchangeRate> GetFor(Currency currency);
}
