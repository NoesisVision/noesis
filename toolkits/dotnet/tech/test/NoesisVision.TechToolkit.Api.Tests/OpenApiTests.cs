using System.Net.Http.Json;
using System.Text.Json.Nodes;
using NoesisVision.TechToolkit.Api.Endpoints;
using NoesisVision.TechToolkit.Api.Tests.Support;

namespace NoesisVision.TechToolkit.Api.Tests;

public sealed class OpenApiTests
{
    [Fact]
    public async Task The_current_document_has_every_version_of_every_endpoint_that_is_not_deprecated()
    {
        await using var shop = await Shop.Started();

        var current = await Document(shop, "current");

        Assert.Equal(
            ["/api/orders/by-use-case/v1", "/api/orders/v2", "/api/orders/{orderId}/cancellation/v1", "/api/orders/{orderId}/v1"],
            PathsOf(current));
        Assert.Equal(("Shop API", "current"), ((string?)current["info"]!["title"], (string?)current["info"]!["version"]));
        Assert.Null(current["paths"]!["/api/orders/v2"]!["post"]!["deprecated"]);
    }

    [Fact]
    public async Task The_deprecated_document_has_the_deprecated_versions_each_with_the_day_it_is_removed()
    {
        await using var shop = await Shop.Started();

        var deprecated = await Document(shop, "deprecated");

        Assert.Equal(["/api/orders/v1"], PathsOf(deprecated));
        var operation = deprecated["paths"]!["/api/orders/v1"]!["post"]!;
        Assert.True((bool?)operation["deprecated"]);
        Assert.Equal("Deprecated since 2026-12-01, removed on 2027-06-30.", (string?)operation["description"]);
    }

    [Fact]
    public async Task Numbers_are_strict_value_objects_are_their_values_and_descriptions_come_from_the_xml_comments()
    {
        await using var shop = await Shop.Started();

        var schemas = (await Document(shop, "current"))["components"]!["schemas"]!;

        Assert.Equal("integer", (string?)schemas["NoesisVision.TechToolkit.Api.Tests.Support.OrderLine"]!["properties"]!["quantity"]!["type"]);
        Assert.Equal("#/components/schemas/NoesisVision.TechToolkit.Api.Tests.Support.CustomerId",
            (string?)schemas["NoesisVision.TechToolkit.Api.Tests.Support.PlaceOrder"]!["properties"]!["customerId"]!["$ref"]);
        Assert.Equal("""{"type":"string","format":"uuid"}""", schemas["NoesisVision.TechToolkit.Api.Tests.Support.CustomerId"]!.ToJsonString());
        Assert.Equal("An order as the customer places it.", (string?)schemas["NoesisVision.TechToolkit.Api.Tests.Support.PlaceOrder"]!["description"]);
    }

    [Fact]
    public async Task An_endpoint_that_creates_is_described_with_201_and_the_body()
    {
        await using var shop = await Shop.Started();

        var responses = (await Document(shop, "current"))["paths"]!["/api/orders/v2"]!["post"]!["responses"]!.AsObject();

        Assert.Equal("#/components/schemas/NoesisVision.TechToolkit.Api.Tests.Support.OrderPlaced",
            (string?)responses["201"]!["content"]!["application/json"]!["schema"]!["$ref"]);
    }

    [Fact]
    public async Task A_schema_does_not_say_that_no_member_will_be_added()
    {
        await using var shop = await Shop.Started();

        var schemas = (await Document(shop, "current"))["components"]!["schemas"]!;

        Assert.Null(schemas["NoesisVision.TechToolkit.Api.Tests.Support.OrderPlaced"]!["additionalProperties"]);
    }

    [Fact]
    public async Task An_enum_is_the_names_of_its_members()
    {
        await using var shop = await Shop.Started(app =>
            app.MapPost(1, "/deliveries", (StrictJsonTests.Shipping shipping) => shipping));

        var schemas = (await Document(shop, "current"))["components"]!["schemas"]!;

        Assert.Equal("""{"enum":["Standard","Express"]}""",
            schemas["NoesisVision.TechToolkit.Api.Tests.StrictJsonTests.Delivery"]!.ToJsonString());
    }

    [Fact]
    public async Task An_enum_that_can_be_left_out_is_the_names_of_its_members_or_null()
    {
        await using var shop = await Shop.Started(app =>
            app.MapPost(1, "/deliveries", (StrictJsonTests.OptionalShipping shipping) => shipping));

        var schemas = (await Document(shop, "current"))["components"]!["schemas"]!;

        Assert.Equal("""{"enum":["Standard","Express"]}""",
            schemas["NoesisVision.TechToolkit.Api.Tests.StrictJsonTests.Delivery"]!.ToJsonString());
        Assert.Equal(
            """{"oneOf":[{"type":"null"},{"$ref":"#/components/schemas/NoesisVision.TechToolkit.Api.Tests.StrictJsonTests.Delivery"}]}""",
            schemas["NoesisVision.TechToolkit.Api.Tests.StrictJsonTests.OptionalShipping"]!["properties"]!["delivery"]!.ToJsonString());
    }

    private static async Task<JsonObject> Document(Shop shop, string name) =>
        (await shop.Client().GetFromJsonAsync<JsonObject>($"/openapi/{name}.json", TestContext.Current.CancellationToken))!;

    private static IEnumerable<string> PathsOf(JsonObject document) =>
        document["paths"]!.AsObject().Select(path => path.Key).Order(StringComparer.Ordinal);
}
