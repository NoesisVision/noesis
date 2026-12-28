using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Http.Json;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Specs.Support;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;
using Online = MyCompany.ECommerce.Sales.OnlineOrdering;
using Wholesale = MyCompany.ECommerce.Sales.WholesaleOrdering;

namespace MyCompany.ECommerce.Sales.Specs.OrderResources;

public sealed class OrderResourcesAtApiLevel(SalesAtApiLevel sales) : IClassFixture<SalesAtApiLevel>, IDisposable
{
    private readonly HttpClient _http = sales.CreateClient();
    private readonly JsonSerializerOptions _json = sales.Services.GetRequiredService<IOptions<JsonOptions>>().Value.SerializerOptions;

    [Fact]
    public async Task WholesaleOrderIsReadAtTheLocationItWasCreatedAt()
    {
        var clientId = ClientId.New();

        using var created = await Send(HttpMethod.Post, "/api/wholesale/orders/v1", new Wholesale.CreateOrder(clientId));
        var orderCreated = await Read<Wholesale.OrderCreated>(created, HttpStatusCode.Created);
        using var read = await Send(HttpMethod.Get, created.Headers.Location!.ToString());
        var order = await Read<Wholesale.OrderDetails>(read, HttpStatusCode.OK);

        Assert.Equal($"/api/wholesale/orders/{orderCreated.OrderId.Value}/v1", created.Headers.Location.OriginalString);
        Assert.Equal((orderCreated.OrderId, clientId, false), (order.OrderId, order.ClientId, order.IsPlaced));
    }

    [Fact]
    public async Task OnlineOrderIsReadAtTheLocationItWasPlacedAt()
    {
        using var priced = await Send(
            HttpMethod.Post,
            "/api/online/cart-pricings/v1",
            new Online.GetCartPrices(ClientId.New(), Currency.PLN, [new Online.CartItemDto(Paper, 2)]));
        var cart = await Read<Online.CartPrices>(priced, HttpStatusCode.OK);

        using var placed = await Send(
            HttpMethod.Post,
            "/api/online/orders/v1",
            new Online.PlaceOrder(cart.ClientId, cart.Currency, cart.Quotes, Invoicing));
        var orderPlaced = await Read<Online.OrderPlaced>(placed, HttpStatusCode.Created);
        using var read = await Send(HttpMethod.Get, placed.Headers.Location!.ToString());
        var order = await Read<Online.OrderDetails>(read, HttpStatusCode.OK);

        Assert.Equal($"/api/online/orders/{orderPlaced.OrderId.Value}/v1", placed.Headers.Location.OriginalString);
        Assert.Equal((orderPlaced.OrderId, cart.ClientId), (order.OrderId, order.ClientId));
        Assert.Equal(cart.Quotes, order.Quotes);
    }

    private Task<HttpResponseMessage> Send(HttpMethod method, string location, object? body = null)
    {
        var request = new HttpRequestMessage(method, location);
        if (body is not null)
            request.Content = JsonContent.Create(body, options: _json);
        return _http.SendAsync(request, TestContext.Current.CancellationToken);
    }

    private async Task<T> Read<T>(HttpResponseMessage response, HttpStatusCode expected)
    {
        Assert.Equal(expected, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<T>(_json, TestContext.Current.CancellationToken))!;
    }

    public void Dispose() => _http.Dispose();
}
