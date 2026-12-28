using System.Net.Http.Json;
using System.Text;
using System.Text.Json.Nodes;

using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using NoesisVision.TechToolkit.Api.Endpoints;
using NoesisVision.TechToolkit.Application;
using NoesisVision.TechToolkit.Errors;
using NoesisVision.TechToolkit.Validation;

namespace NoesisVision.TechToolkit.Api.Tests.Support;

/// <summary>An application with everything the package offers, wired as its README says.</summary>
public sealed class Shop : IAsyncDisposable
{
    private readonly WebApplication _app;

    private Shop(WebApplication app) => _app = app;

    public Orders Orders => _app.Services.GetRequiredService<Orders>();

    public IServiceProvider Services => _app.Services;

    public static async Task<Shop> Started(Action<IEndpointRouteBuilder>? map = null)
    {
        var builder = WebApplication.CreateBuilder(new WebApplicationOptions { EnvironmentName = "Production" });
        builder.WebHost.UseTestServer();
        builder.Logging.ClearProviders();

        builder.AddErrorHandling("urn:shop:problems:");
        builder.AddStrictJson();
        builder.AddNodaTimeJson();
        builder.AddApiVersions();
        builder.AddOpenApiDocuments("Shop API", (name, configure) => builder.Services.AddOpenApi(name, configure));
        builder.Services
            .AddSingleton<Orders>()
            .AddCommandHandlers(typeof(Shop).Assembly)
            .AddValidators(typeof(Shop).Assembly)
            .DecorateCommandHandlersOutermostFirst(typeof(ValidatingCommandHandler<>), typeof(ValidatingCommandHandler<,>))
            .AddBehaviorsOf(typeof(Ordering))
            .DecorateUseCasesOutermostFirst(typeof(ValidatingUseCase<,>));

        var app = builder.Build();
        app.UseErrorHandling();
        app.UseApiVersions();
        app.MapOpenApi(OpenApiDocuments.Route);
        MapOrders(app);
        map?.Invoke(app);

        try
        {
            await app.StartAsync(TestContext.Current.CancellationToken);
        }
        catch
        {
            await app.DisposeAsync();
            throw;
        }

        return new Shop(app);
    }

    public HttpClient Client() => _app.GetTestClient();

    public static StringContent Json(string body) => new(body, Encoding.UTF8, "application/json");

    public static async Task<JsonObject> Problem(HttpResponseMessage response, int status)
    {
        Assert.Equal(status, (int)response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        return (await response.Content.ReadFromJsonAsync<JsonObject>(TestContext.Current.CancellationToken))!;
    }

    public ValueTask DisposeAsync() => _app.DisposeAsync();

    private static void MapOrders(IEndpointRouteBuilder app)
    {
        var orders = app.MapGroup("/api/orders");

        orders.MapPost(1, "/", Place, deprecated: new DateOnly(2026, 12, 1), sunset: new DateOnly(2027, 6, 30));
        orders.MapPost(2, "/", Place);
        orders.MapPost<PlaceOrder, OrderPlaced>(1, "/by-use-case");
        orders.MapPost(1, "/{orderId:guid}/cancellation",
            (Guid orderId, CancelOrderRequest request, CommandHandler<CancelOrder> handler) =>
                handler.NoContent(new CancelOrder(orderId, request.Reason)));
        orders.MapGet(1, "/{orderId:guid}", (Guid orderId) => new OrderPlaced(orderId)).WithName("GetOrder");
    }

    private static Task<CreatedResource<OrderPlaced>> Place(PlaceOrder command, CommandHandler<PlaceOrder, OrderPlaced> handler) =>
        handler.CreatedAtRoute(command, "GetOrder", placed => new { orderId = placed.OrderId, version = "1" });
}
