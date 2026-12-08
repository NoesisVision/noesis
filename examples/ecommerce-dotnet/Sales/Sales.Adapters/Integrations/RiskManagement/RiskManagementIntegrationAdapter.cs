using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Integrations.RiskManagement;

namespace MyCompany.ECommerce.Sales.Adapters.Integrations.RiskManagement;

public class RiskManagementIntegrationAdapter : RiskManagementIntegration
{
    public Task<Money> GetMaxOrderTotalCostFor(ClientId clientId) => throw new NotImplementedException();
}
