using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Integrations.RiskManagement;

[Layer("Adapters")]
[OutAdapter]
[ConnectsTo("Risk Management")]
public class RiskManagementIntegrationAdapter : RiskManagementIntegration
{
    public Task<Money> GetMaxOrderTotalCostFor(ClientId clientId) => throw new NotImplementedException();
}
