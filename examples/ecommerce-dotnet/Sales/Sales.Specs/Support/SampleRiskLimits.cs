using System.Collections.Concurrent;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Integrations.RiskManagement;
using NoesisVision.BddToolkit;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>
/// Risk Management as the specs see it: an order of a client may cost at most 1 000 000 PLN,
/// unless a scenario gives the client a lower maximum.
/// </summary>
public sealed class SampleRiskLimits : RiskManagementIntegration
{
    private readonly ConcurrentDictionary<ClientId, Money> _maxOrderTotalCosts = [];

    public Task<Money> GetMaxOrderTotalCostFor(ClientId clientId) =>
        Task.FromResult(_maxOrderTotalCosts.GetValueOrDefault(clientId, Sample.Pln(1_000_000)));

    public void Allow(ClientId clientId, Money maxOrderTotalCost) => _maxOrderTotalCosts[clientId] = maxOrderTotalCost;
}

/// <summary>Risk Management, as a scenario run Via a driver reaches it.</summary>
public static class RiskManagementBehaviors
{
    public static readonly Behavior<(ClientId, Money), Nothing> AllowOrdersUpTo =
        Bdd.Behavior((SampleRiskLimits riskManagement, ClientId clientId, Money maxOrderTotalCost) =>
            riskManagement.Allow(clientId, maxOrderTotalCost));
}
