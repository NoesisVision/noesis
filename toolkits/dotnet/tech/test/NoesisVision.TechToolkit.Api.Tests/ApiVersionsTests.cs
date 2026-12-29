using System.Net;
using System.Net.Http.Json;
using NoesisVision.TechToolkit.Api.Endpoints;
using NoesisVision.TechToolkit.Api.Tests.Support;

namespace NoesisVision.TechToolkit.Api.Tests;

public sealed class ApiVersionsTests
{
    private static readonly object Order =
        new { customerId = Guid.NewGuid(), lines = new[] { new { sku = "paper", quantity = 1, currency = "EUR" } } };

    [Fact]
    public async Task A_deprecated_version_of_an_endpoint_reports_its_deprecation_and_sunset()
    {
        await using var shop = await Shop.Started();

        var response = await shop.Client().PostAsJsonAsync("/api/orders/v1", Order, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        AssertReportsTheDeprecationOfTheFirstPlacementOnce(response);
    }

    [Fact]
    public async Task A_problem_that_an_exception_handler_writes_reports_them_too()
    {
        await using var shop = await Shop.Started();

        var response = await shop.Client().PostAsync("/api/orders/v1", Shop.Json("{"), TestContext.Current.CancellationToken);

        await Shop.Problem(response, 400);
        AssertReportsTheDeprecationOfTheFirstPlacementOnce(response);
    }

    [Fact]
    public async Task The_current_version_reports_no_deprecation_and_links_to_the_version_it_names()
    {
        await using var shop = await Shop.Started();

        var response = await shop.Client().PostAsJsonAsync("/api/orders/v2", Order, TestContext.Current.CancellationToken);

        Assert.Equal(["2"], response.Headers.GetValues("api-supported-versions"));
        Assert.False(response.Headers.Contains("Deprecation"));
        Assert.False(response.Headers.Contains("Sunset"));
        Assert.Matches("^/api/orders/[0-9a-f-]{36}/v1$", response.Headers.Location?.OriginalString);
        var created = await shop.Client().GetAsync(response.Headers.Location, TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.OK, created.StatusCode);
    }

    [Fact]
    public async Task Each_endpoint_has_versions_of_its_own()
    {
        await using var shop = await Shop.Started();
        var orderId = Guid.NewGuid();
        shop.Orders.Add(orderId);

        var cancellation = await shop.Client().PostAsync($"/api/orders/{orderId}/cancellation/v1",
            Shop.Json("""{ "reason": "Too late" }"""), TestContext.Current.CancellationToken);
        var secondRead = await shop.Client().GetAsync($"/api/orders/{orderId}/v2", TestContext.Current.CancellationToken);

        Assert.Equal(["1"], cancellation.Headers.GetValues("api-supported-versions"));
        Assert.False(cancellation.Headers.Contains("api-deprecated-versions"));
        Assert.Equal(HttpStatusCode.NotFound, secondRead.StatusCode);
    }

    [Fact]
    public async Task A_slash_at_the_end_of_a_route_does_not_make_another_endpoint()
    {
        await using var shop = await Shop.Started(app =>
        {
            app.MapGet(1, "/stock", () => 1);
            app.MapGet(2, "/stock/", () => 2);
        });

        var response = await shop.Client().GetAsync("/stock/v2", TestContext.Current.CancellationToken);

        Assert.Equal(["1, 2"], response.Headers.GetValues("api-supported-versions"));
    }

    [Fact]
    public async Task A_version_that_the_endpoint_does_not_have_is_a_404()
    {
        await using var shop = await Shop.Started();

        var response = await shop.Client().PostAsJsonAsync("/api/orders/v3", Order, TestContext.Current.CancellationToken);

        await Shop.Problem(response, 404);
    }

    private static void AssertReportsTheDeprecationOfTheFirstPlacementOnce(HttpResponseMessage response)
    {
        Assert.Equal(["1"], response.Headers.GetValues("api-deprecated-versions"));
        Assert.Equal(["1"], response.Headers.GetValues("api-deprecated-versions"));
        Assert.Equal(["@1796083200"], response.Headers.GetValues("Deprecation"));
        Assert.Equal(["Wed, 30 Jun 2027 00:00:00 GMT"], response.Headers.GetValues("Sunset"));
    }
}
