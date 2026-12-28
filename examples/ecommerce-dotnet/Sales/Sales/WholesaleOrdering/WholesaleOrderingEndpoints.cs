using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Products;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Api.Endpoints;
using NoesisVision.TechToolkit.Application;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Adapters")]
[InAdapter]
public static class WholesaleOrderingEndpoints
{
    private const string OrderRoute = "WholesaleOrder";

    public static IEndpointRouteBuilder MapWholesaleOrdering(this IEndpointRouteBuilder api)
    {
        var wholesale = api.MapGroup("/wholesale")
            .WithTags("Wholesale ordering");
        wholesale.MapPost(
            1,
            "/orders",
            (CreateOrder command, UseCase<CreateOrder, OrderCreated> createOrder) =>
                createOrder.CreatedAtRoute(
                    command,
                    OrderRoute,
                    created => new { orderId = created.OrderId.Value, version = "1" }));
        wholesale.MapGet(
            1,
            "/orders/{orderId:guid}",
            (OrderId orderId, UseCase<GetOrder, OrderDetails> getOrder) => getOrder(new GetOrder(orderId)))
            .WithName(OrderRoute)
            .ProducesProblem(StatusCodes.Status404NotFound);
        wholesale.MapPost<AddToOrder, AddedToOrder>(1, "/orders/items")
            .ProducesProblem(StatusCodes.Status404NotFound);
        wholesale.MapGet(
            1,
            "/orders/{orderId:guid}/offer",
            (OrderId orderId, Currency currency, UseCase<GetOffer, OfferCalculated> calculateOffer) =>
                calculateOffer(new GetOffer(orderId, currency)))
            .ProducesProblem(StatusCodes.Status404NotFound);
        wholesale.MapPost<ConfirmOffer, OfferConfirmed>(1, "/orders/offer-confirmations")
            .ProducesProblem(StatusCodes.Status404NotFound);
        wholesale.MapPost<PlaceOrder, OrderPlaced>(1, "/orders/placements")
            .ProducesProblem(StatusCodes.Status404NotFound);
        wholesale.MapGet(
            1,
            "/quick-quotes",
            (
                ClientId clientId,
                ProductId productId,
                int amount,
                AmountUnit unit,
                Currency currency,
                UseCase<GetQuickQuote, QuickQuoteCalculated> calculateQuickQuote) =>
                calculateQuickQuote(new GetQuickQuote(clientId, productId, amount, unit, currency)));
        return api;
    }
}
