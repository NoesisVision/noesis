using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Integrations.RiskManagement;

namespace MyCompany.ECommerce.Sales.Specs.Support;

internal sealed class NoRiskLimits : RiskManagementIntegration
{
    public Task<Money> GetMaxOrderTotalCostFor(ClientId clientId) =>
        Task.FromResult(new Money(1_000_000, Currency.PLN));
}
