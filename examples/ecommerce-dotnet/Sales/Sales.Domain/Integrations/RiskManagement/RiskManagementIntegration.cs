using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Integrations.RiskManagement;

[Gateway]
public interface RiskManagementIntegration
{
    Task<Money> GetMaxOrderTotalCostFor(ClientId clientId);
}
