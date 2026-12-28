using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Orders.PriceChanges;

namespace MyCompany.ECommerce.Sales.Specs.Orders;

internal static class PriceChangesPoliciesBehaviors
{
    public static readonly Behavior<ClientId, PriceChangesPolicy> ChoosePriceChangesPolicy =
        Bdd.Behavior((PriceChangesPolicies policies, ClientId clientId) => policies.ChooseFor(clientId));
}
