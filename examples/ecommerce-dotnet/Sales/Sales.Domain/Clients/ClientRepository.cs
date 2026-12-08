using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Clients;

[Repository]
public interface ClientRepository
{
    Task<ClientStatus> GetStatusFor(ClientId clientId);
}