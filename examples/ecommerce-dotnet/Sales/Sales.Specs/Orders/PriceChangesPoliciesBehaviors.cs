using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Orders.PriceChanges;

namespace MyCompany.ECommerce.Sales.Specs.Orders;

/// <summary>The behaviors of the <see cref="PriceChangesPolicies"/> factory that specs name.</summary>
internal static class PriceChangesPoliciesBehaviors
{
    public static readonly Behavior<ClientId, PriceChangesPolicy> ChoosePriceChangesPolicy =
        Bdd.Behavior((PriceChangesPolicies policies, ClientId clientId) => policies.ChooseFor(clientId));
}
