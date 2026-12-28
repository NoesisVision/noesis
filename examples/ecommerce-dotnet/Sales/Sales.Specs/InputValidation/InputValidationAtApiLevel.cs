using System.Net;
using System.Text;
using Microsoft.AspNetCore.Http;
using MyCompany.ECommerce.Sales.Specs.Support;

namespace MyCompany.ECommerce.Sales.Specs.InputValidation;

/// <summary>
/// A request is refused with 400 before any use case runs, and the problem names the member or the parameter as the
/// client sent it: a value that its value object refuses, an enum by a name it does not have or by a number, and a
/// member left out. Each refusal has a code; why, in words, is only in the log.
/// </summary>
public sealed class InputValidationAtApiLevel(SalesAtApiLevel sales) : IClassFixture<SalesAtApiLevel>
{
    [Fact]
    public Task EmptyIdIsRefused() => AssertRefused(
        Post("/api/wholesale/orders/placements/v1", $$"""{ "orderId": "{{Guid.Empty}}" }"""),
        "orderId", "empty-id");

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
        "cartItems[0].productId", "empty-id");

    [Fact]
    public Task CurrencyTheDomainDoesNotKnowIsRefused() => AssertRefused(
        Post("/api/online/cart-pricings/v1", $$"""{ "clientId": "{{Guid.NewGuid()}}", "currency": "GBP", "cartItems": [] }"""),
        "currency", "unreadable");

    [Fact]
    public Task IdLeftOutIsRequired() => AssertRefused(
        Post("/api/wholesale/orders/placements/v1", "{}"),
        "orderId", "required");

    [Theory]
    [InlineData(
        """{ "clientId": "5f0c4f6e-6f0e-4a3c-9d57-0f3f6f1f8f11", "currency": "PLN" }""",
        "cartItems", "required")]
    [InlineData(
        """{ "clientId": "5f0c4f6e-6f0e-4a3c-9d57-0f3f6f1f8f11", "currency": "PLN", "cartItems": null }""",
        "cartItems", "unreadable")]
    [InlineData(
        """{ "clientId": "5f0c4f6e-6f0e-4a3c-9d57-0f3f6f1f8f11", "currency": "PLN", "cartItems": [null] }""",
        "cartItems[0]", "required")]
    public Task ListLeftOutOrWithNothingInItIsRefused(string json, string member, string code) => AssertRefused(
        Post("/api/online/cart-pricings/v1", json),
        member, code);

    [Fact]
    public Task EmptyIdInTheRouteIsRefused() => AssertRefused(
        new HttpRequestMessage(HttpMethod.Get, $"/api/wholesale/orders/{Guid.Empty}/v1"),
        "orderId", "unreadable");

    [Theory]
    [InlineData("pln")]
    [InlineData("0")]
    [InlineData("7")]
    public Task CurrencyInTheQueryOnlyByTheNameOfItsMember(string currency) => AssertRefused(
        new HttpRequestMessage(HttpMethod.Get, $"/api/wholesale/orders/{Guid.NewGuid()}/offer/v1?currency={currency}"),
        "currency", "unreadable");

    private async Task AssertRefused(HttpRequestMessage request, string member, string code)
    {
        using var http = sales.CreateClient();
        using var response = await http.SendAsync(request, TestContext.Current.CancellationToken);
        var problem = await response.Content.ReadFromJsonAsync<HttpValidationProblemDetails>(
            TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("urn:mycommerce:problems:validation", problem?.Type);
        Assert.Equal(new Dictionary<string, string[]> { [member] = [code] }, problem?.Errors);
    }

    private static HttpRequestMessage Post(string path, string json) =>
        new(HttpMethod.Post, path) { Content = new StringContent(json, Encoding.UTF8, "application/json") };
}
