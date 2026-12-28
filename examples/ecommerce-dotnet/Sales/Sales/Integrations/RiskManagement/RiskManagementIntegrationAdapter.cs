using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;

namespace MyCompany.ECommerce.Sales.Integrations.RiskManagement;

[Layer("Adapters")]
[OutAdapter]
[ConnectsTo("Risk Management")]
internal sealed class RiskManagementIntegrationAdapter : RiskManagementIntegration
{
    public Task<Money> GetMaxOrderTotalCostFor(ClientId clientId) => throw new NotImplementedException();
}
