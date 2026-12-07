using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using NoesisVision.Annotations.Domain;

namespace MyCompany.ECommerce.Sales.Integrations.RiskManagement;

[ExternalSystemIntegration("Risk Management")]
public interface RiskManagementIntegration
{
    Task<Money> GetMaxOrderTotalCostFor(ClientId clientId);
}
