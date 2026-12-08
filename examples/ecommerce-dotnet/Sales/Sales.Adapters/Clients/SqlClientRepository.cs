using MyCompany.ECommerce.Sales.Clients;

namespace MyCompany.ECommerce.Sales.Adapters.Clients;

public class SqlClientRepository : ClientRepository
{
    public Task<ClientStatus> GetStatusFor(ClientId clientId) => throw new NotImplementedException();
}
