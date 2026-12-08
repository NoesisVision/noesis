using MyCompany.ECommerce.Sales.Commons;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.ExchangeRates;

[Gateway]
public interface ExchangeRateProvider
{
    Task<ExchangeRate> GetFor(Currency currency);
}
