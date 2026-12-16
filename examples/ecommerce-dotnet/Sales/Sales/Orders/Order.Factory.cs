using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Integrations.RiskManagement;
using MyCompany.ECommerce.Sales.Pricing;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit;

namespace MyCompany.ECommerce.Sales.Orders;

public partial class Order
{
    [Factory]
    public class Factory(RiskManagementIntegration riskManagement)
    {
        public async Task<Order> NewWithMaxTotalCostFor(ClientId clientId)
        {
            var maxTotalCost = await riskManagement.GetMaxOrderTotalCostFor(clientId);
            return NewWith(maxTotalCost);
        }
        
        public Order NewWith(Money maxTotalCost)
        {
            if (maxTotalCost.Currency != Currency.PLN) throw new DomainError();
            return new Order(OrderId.New(), maxTotalCost, placedOn: null, items: []);
        }

        public Order ImmediatelyPlacedBasedOn(Offer offer, DateTime now)
        {
            var items = offer.Quotes.Select(quote => new Item(quote.ProductAmount, new FinalAgreement(quote.Price)));
            return new Order(OrderId.New(), offer.TotalPrice, placedOn: now, items);
        }
    }
}