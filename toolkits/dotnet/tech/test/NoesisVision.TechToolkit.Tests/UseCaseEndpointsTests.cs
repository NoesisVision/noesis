using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace NoesisVision.TechToolkit.Tests;

public sealed class UseCaseEndpointsTests : IAsyncLifetime
{
    private WebApplication _app = null!;
    private HttpClient _http = null!;

    public async ValueTask InitializeAsync()
    {
        var builder = WebApplication.CreateSlimBuilder();
        builder.WebHost.UseTestServer();
        builder.Services
            .AddScoped(_ => new Stock("paper"))
            .AddScoped(_ => new Archive())
            .AddBehaviorsOf(typeof(Ordering));
        _app = builder.Build();
        var orders = _app.MapGroup("/orders").AddEndpointFilter(UseCaseEndpoints.Refusing<OutOfStock>);
        orders.MapPost<PlaceOrder, OrderPlaced>("/placements");
        orders.MapPost<CancelOrder, OrderCancelled>("/cancellations");
        orders.MapPost<ReturnOrder, OrderPlaced>("/returns");
        await _app.StartAsync(TestContext.Current.CancellationToken);
        _http = _app.GetTestClient();
    }

    [Fact]
    public async Task APostRunsTheUseCaseThatTakesItsBody()
    {
        var response = await _http.PostAsJsonAsync("/orders/placements", new PlaceOrder("paper"),
            TestContext.Current.CancellationToken);

        response.EnsureSuccessStatusCode();
        Assert.Equal(new OrderPlaced("paper"),
            await response.Content.ReadFromJsonAsync<OrderPlaced>(TestContext.Current.CancellationToken));
    }

    [Fact]
    public async Task ARefusalOfTheDomainIs422WithProblemDetailsThatNameIt()
    {
        var response = await _http.PostAsJsonAsync("/orders/placements", new PlaceOrder("ink"),
            TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.UnprocessableEntity, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>(TestContext.Current.CancellationToken);
        Assert.Equal(StatusCodes.Status422UnprocessableEntity, problem.GetProperty("status").GetInt32());
        Assert.Equal("ink is out of stock.", problem.GetProperty("detail").GetString());
        Assert.Equal(nameof(OutOfStock), problem.GetProperty("code").GetString());
    }

    [Fact]
    public async Task ARefusalOfAKindOfItsOwnIsNamedByItsKindAndWithoutAMessageHasNoDetail()
    {
        var response = await _http.PostAsJsonAsync("/orders/returns", new ReturnOrder("glue"),
            TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.UnprocessableEntity, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>(TestContext.Current.CancellationToken);
        Assert.Equal(nameof(NotInStock), problem.GetProperty("code").GetString());
        Assert.False(problem.TryGetProperty("detail", out _));
    }

    [Fact]
    public async Task AnErrorThatIsNoRefusalPassesTheFilter()
    {
        // The test server hands an unhandled error to the client instead of answering 500.
        var error = await Assert.ThrowsAsync<InvalidOperationException>(() => _http.PostAsJsonAsync("/orders/returns",
            new ReturnOrder("paper"), TestContext.Current.CancellationToken));

        Assert.Equal("The till is closed.", error.Message);
    }

    public async ValueTask DisposeAsync()
    {
        _http.Dispose();
        await _app.DisposeAsync();
    }
}
