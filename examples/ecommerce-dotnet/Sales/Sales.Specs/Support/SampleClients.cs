using System.Collections.Concurrent;
using MyCompany.ECommerce.Sales.Clients;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>Every client is a normal client, unless a scenario makes one a VIP.</summary>
internal sealed class SampleClients : ClientRepository
{
    private readonly ConcurrentDictionary<ClientId, ClientStatus> _statuses = [];

    public Task<ClientStatus> GetStatusFor(ClientId clientId) =>
        Task.FromResult(_statuses.GetValueOrDefault(clientId, ClientStatus.Normal));

    public void MakeVip(ClientId clientId) => _statuses[clientId] = ClientStatus.Vip;
}
