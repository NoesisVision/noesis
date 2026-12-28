using MyCompany.ECommerce.Sales.Clients;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Orders.PriceChanges;

[Layer("Domain")]
[Factory]
public class PriceChangesPolicies(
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
            _ => throw new ArgumentOutOfRangeException(nameof(clientStatus), clientStatus, null)
        };
    }
}
