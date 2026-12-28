using MyCompany.ECommerce.Sales.Clients;

namespace MyCompany.ECommerce.Sales.Orders.PriceChanges;

[Layer("Domain")]
[Factory]
internal sealed class PriceChangesPolicies(
    AllowAnyPriceChanges allowAny,
    AllowPriceChangesIfTotalPriceIsNotHigher allowIfTotalPriceIsNotHigher,
    ClientRepository clients)
{
    public async Task<PriceChangesPolicy> ChooseFor(ClientId clientId)
    {
        var clientStatus = await clients.GetStatusFor(clientId);
        return clientStatus switch
        {
            ClientStatus.Normal => allowAny,
            ClientStatus.Vip => allowIfTotalPriceIsNotHigher,
            _ => throw new DesignError($"Clients of status {clientStatus} have no price changes policy.")
        };
    }
}
