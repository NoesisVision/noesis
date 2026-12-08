using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Integrations.RiskManagement;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Adapters.Integrations.RiskManagement;

[OutAdapter]
[ConnectsTo("Risk Management")]
public class RiskManagementIntegrationAdapter : RiskManagementIntegration
{
    public Task<Money> GetMaxOrderTotalCostFor(ClientId clientId) => throw new NotImplementedException();
}
