using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Integrations.RiskManagement;
using MyCompany.ECommerce.Sales.Pricing;
using NodaTime;

namespace MyCompany.ECommerce.Sales.Orders;

internal sealed partial class Order
{
    [Factory]
    public sealed class Factory(RiskManagementIntegration riskManagement)
    {
        public async Task<Order> NewWithMaxTotalCostFor(ClientId clientId)
        {
            var maxTotalCost = await riskManagement.GetMaxOrderTotalCostFor(clientId);
            return NewWith(maxTotalCost);
        }

        public Order NewWith(Money maxTotalCost)
        {
            if (maxTotalCost.Currency != Currency.PLN)
                throw new UnfixableDomainError(
                    "The maximum total cost of an order is in zlotys.",
                    code: "maximum-total-cost-not-in-zlotys");

            var order = new Order(OrderId.New());
            order.Record(new Created(order.Id, maxTotalCost));
            return order;
        }

        public Order ImmediatelyPlacedBasedOn(Offer offer, Instant now)
        {
            var order = new Order(OrderId.New());
            List<StateChanged> changes = [new Created(order.Id, offer.TotalPrice)];
            foreach (var quote in offer.Quotes)
            {
                changes.Add(new ProductAdded(quote.ProductAmount));
                changes.Add(new PriceAgreementSet(quote.ProductAmount.ProductUnit, new FinalAgreement(quote.Price)));
            }

            changes.Add(new Placed(now));
            order.Record(changes);
            return order;
        }
    }
}
