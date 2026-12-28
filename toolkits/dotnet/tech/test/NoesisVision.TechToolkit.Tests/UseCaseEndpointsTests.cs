using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

using NoesisVision.TechToolkit.Application;
using NoesisVision.TechToolkit.Errors;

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
        builder.AddErrorHandling("urn:shop:problems:");
        _app = builder.Build();
        _app.UseErrorHandling();
        var orders = _app.MapGroup("/orders");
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

    [Theory]
    [InlineData("")]
    [InlineData("null")]
    public async Task ABodyLeftOutIsA400BeforeTheUseCaseRuns(string body)
    {
        var response = await _http.PostAsync("/orders/placements", new StringContent(body, Encoding.UTF8, "application/json"),
            TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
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
        Assert.Equal("out-of-stock", problem.GetProperty("code").GetString());
    }

    [Fact]
    public async Task ARefusalWithoutACodeOfItsOwnHasTheGeneralCode()
    {
        var response = await _http.PostAsJsonAsync("/orders/returns", new ReturnOrder("glue"),
            TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.UnprocessableEntity, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>(TestContext.Current.CancellationToken);
        Assert.Equal("domain-error", problem.GetProperty("code").GetString());
        Assert.Equal("Glue cannot be returned.", problem.GetProperty("detail").GetString());
    }

    [Fact]
    public async Task AnErrorThatIsNoRefusalIsA500ThatShowsNothingOfIt()
    {
        var response = await _http.PostAsJsonAsync("/orders/returns", new ReturnOrder("paper"),
            TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        Assert.DoesNotContain("till", await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
    }

    public async ValueTask DisposeAsync()
    {
        _http.Dispose();
        await _app.DisposeAsync();
    }
}
