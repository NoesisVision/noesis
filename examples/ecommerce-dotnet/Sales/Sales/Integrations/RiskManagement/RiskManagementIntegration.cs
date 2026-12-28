using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;

namespace MyCompany.ECommerce.Sales.Integrations.RiskManagement;

[Layer("Domain")]
[Gateway]
internal interface RiskManagementIntegration
{
    Task<Money> GetMaxOrderTotalCostFor(ClientId clientId);
}
