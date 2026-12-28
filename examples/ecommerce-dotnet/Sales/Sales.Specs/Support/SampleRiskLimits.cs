using System.Collections.Concurrent;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Integrations.RiskManagement;

namespace MyCompany.ECommerce.Sales.Specs.Support;

internal sealed class SampleRiskLimits : RiskManagementIntegration
{
    private readonly ConcurrentDictionary<ClientId, Money> _maxOrderTotalCosts = [];

    public Task<Money> GetMaxOrderTotalCostFor(ClientId clientId) =>
        Task.FromResult(_maxOrderTotalCosts.GetValueOrDefault(clientId, Sample.Pln(1_000_000)));

    public void Allow(ClientId clientId, Money maxOrderTotalCost) => _maxOrderTotalCosts[clientId] = maxOrderTotalCost;
}

internal static class RiskManagementBehaviors
{
    public static readonly Behavior<(ClientId, Money), Nothing> AllowOrdersUpTo =
        Bdd.Behavior((SampleRiskLimits riskManagement, ClientId clientId, Money maxOrderTotalCost) =>
            riskManagement.Allow(clientId, maxOrderTotalCost));
}
