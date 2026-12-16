using MyCompany.ECommerce.Sales.Clients;

namespace MyCompany.ECommerce.Sales.Specs.Support;

internal sealed class NormalClients : ClientRepository
{
    public Task<ClientStatus> GetStatusFor(ClientId clientId) => Task.FromResult(ClientStatus.Normal);
}
