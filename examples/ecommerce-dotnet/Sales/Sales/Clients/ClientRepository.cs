using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Clients;

[Layer("Domain")]
[Repository]
public interface ClientRepository
{
    Task<ClientStatus> GetStatusFor(ClientId clientId);
}
