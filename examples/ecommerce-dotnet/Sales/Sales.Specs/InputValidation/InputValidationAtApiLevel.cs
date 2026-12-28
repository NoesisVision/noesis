using System.Net;
using System.Text;
using Microsoft.AspNetCore.Http;
using MyCompany.ECommerce.Sales.Specs.Support;

namespace MyCompany.ECommerce.Sales.Specs.InputValidation;

/// <summary>
/// A request is refused with 400 before any use case runs, and the problem names the member or the parameter as the
/// client sent it: a value that its value object refuses, an enum by a name it does not have or by a number, and a
/// member left out. In JSON a refused value comes with the message of the domain.
/// </summary>
public sealed class InputValidationAtApiLevel(SalesAtApiLevel sales) : IClassFixture<SalesAtApiLevel>
{
    [Fact]
    public Task EmptyIdIsRefusedWithTheMessageOfTheDomain() => AssertRefused(
        Post("/api/wholesale/orders/placements/v1", $$"""{ "orderId": "{{Guid.Empty}}" }"""),
        "orderId", "An order id cannot be empty.");

    [Fact]
    public Task EmptyIdInAListIsRefusedAtItsPlaceInTheList() => AssertRefused(
        Post(
            "/api/online/cart-pricings/v1",
            $$"""
            {
              "clientId": "{{Guid.NewGuid()}}",
              "currency": "PLN",
              "cartItems": [{ "productId": "{{Guid.Empty}}", "amount": 2 }]
            }
            """),
        "cartItems[0].productId", "A product id cannot be empty.");

    [Fact]
    public Task CurrencyTheDomainDoesNotKnowIsRefused() => AssertRefused(
        Post("/api/online/cart-pricings/v1", $$"""{ "clientId": "{{Guid.NewGuid()}}", "currency": "GBP", "cartItems": [] }"""),
        "currency", "The value cannot be read.");

    [Fact]
    public Task IdLeftOutIsRequired() => AssertRefused(
        Post("/api/wholesale/orders/placements/v1", "{}"),
        "orderId", "A value is required.");

    [Theory]
    [InlineData(
        """{ "clientId": "5f0c4f6e-6f0e-4a3c-9d57-0f3f6f1f8f11", "currency": "PLN" }""",
        "cartItems", "A value is required.")]
    [InlineData(
        """{ "clientId": "5f0c4f6e-6f0e-4a3c-9d57-0f3f6f1f8f11", "currency": "PLN", "cartItems": null }""",
        "cartItems", "The value cannot be read.")]
    [InlineData(
        """{ "clientId": "5f0c4f6e-6f0e-4a3c-9d57-0f3f6f1f8f11", "currency": "PLN", "cartItems": [null] }""",
        "cartItems[0]", "'Cart Items' must not be empty.")]
    public Task ListLeftOutOrWithNothingInItIsRefused(string json, string member, string message) => AssertRefused(
        Post("/api/online/cart-pricings/v1", json),
        member, message);

    [Fact]
    public Task EmptyIdInTheRouteIsRefused() => AssertRefused(
        new HttpRequestMessage(HttpMethod.Get, $"/api/wholesale/orders/{Guid.Empty}/v1"),
        "orderId", "The value cannot be read.");

    [Theory]
    [InlineData("pln")]
    [InlineData("0")]
    [InlineData("7")]
    public Task CurrencyInTheQueryOnlyByTheNameOfItsMember(string currency) => AssertRefused(
        new HttpRequestMessage(HttpMethod.Get, $"/api/wholesale/orders/{Guid.NewGuid()}/offer/v1?currency={currency}"),
        "currency", "The value cannot be read.");

    private async Task AssertRefused(HttpRequestMessage request, string member, string message)
    {
        using var http = sales.CreateClient();
        using var response = await http.SendAsync(request, TestContext.Current.CancellationToken);
        var problem = await response.Content.ReadFromJsonAsync<HttpValidationProblemDetails>(
            TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("urn:mycommerce:problems:validation", problem?.Type);
        Assert.Equal(new Dictionary<string, string[]> { [member] = [message] }, problem?.Errors);
    }

    private static HttpRequestMessage Post(string path, string json) =>
        new(HttpMethod.Post, path) { Content = new StringContent(json, Encoding.UTF8, "application/json") };
}
