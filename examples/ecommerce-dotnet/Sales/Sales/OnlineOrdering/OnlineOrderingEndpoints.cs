using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using MyCompany.ECommerce.Sales.Orders;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Api.Endpoints;
using NoesisVision.TechToolkit.Application;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Adapters")]
[InAdapter]
public static class OnlineOrderingEndpoints
{
    private const string OrderRoute = "OnlineOrder";

    public static IEndpointRouteBuilder MapOnlineOrdering(this IEndpointRouteBuilder api)
    {
        var online = api.MapGroup("/online")
            .WithTags("Online ordering");
        online.MapPost<PriceCart, CartPriced>(1, "/cart-pricings");
        online.MapPost(
            1,
            "/orders",
            (PlaceOrder command, UseCase<PlaceOrder, OrderPlaced> placeOrder) =>
                placeOrder.CreatedAtRoute(
                    command,
                    OrderRoute,
                    placed => new { orderId = placed.OrderId.Value, version = "1" }));
        online.MapGet(
            1,
            "/orders/{orderId:guid}",
            (OrderId orderId, UseCase<GetOrder, OrderDetails> getOrder) => getOrder(new GetOrder(orderId)))
            .WithName(OrderRoute)
            .ProducesProblem(StatusCodes.Status404NotFound);
        return api;
    }
}
