using System.Net.Http.Json;
using System.Text.Json.Nodes;
using NodaTime;
using NoesisVision.TechToolkit.Api.Endpoints;
using NoesisVision.TechToolkit.Api.Tests.Support;
using NoesisVision.TechToolkit.Domain;

namespace NoesisVision.TechToolkit.Api.Tests;

public sealed class NodaTimeJsonTests
{
    private const string Full = """{"shippedAt":"2026-03-31T12:15:30.25Z","signedAt":"2026-03-31T14:15:30+02:00","arrivesAt":"2026-04-02T08:00:00","dueOn":"2026-04-03","opensAt":"07:30:00","warranty":"P2Y6M","reaction":"PT1.5S","travel":"30:15:00","returnedAt":"2026-05-01T00:00:00Z","returnBy":"P1M","placedAt":"2026-03-01T00:00:00Z","days":["2026-04-01"],"stops":["2026-04-01T10:00:00Z",null],"closings":{"depot":"18:00:00"}}""";

    [Fact]
    public async Task Each_type_is_read_and_written_as_text()
    {
        await using var shop = await WithDeliveries();

        Assert.Equal(JsonNode.Parse(Full)!.ToJsonString(), await Sent(shop, Full));
    }

    [Fact]
    public async Task A_value_that_may_be_missing_is_null()
    {
        await using var shop = await WithDeliveries();
        var body = With("returnedAt", null, "returnBy", null);

        Assert.Equal(body, await Sent(shop, body));
    }

    [Theory]
    [InlineData("shippedAt", "\"yesterday\"")]
    [InlineData("shippedAt", "\"2026-03-31T12:15:30\"")]
    [InlineData("shippedAt", "1774959330")]
    [InlineData("shippedAt", "null")]
    [InlineData("arrivesAt", "\"2026-04-02T08:00:00Z\"")]
    [InlineData("dueOn", "\"2026-02-30\"")]
    [InlineData("opensAt", "\"25:00:00\"")]
    [InlineData("warranty", "\"two years\"")]
    [InlineData("warranty", "null")]
    [InlineData("travel", "\"PT1H\"")]
    [InlineData("returnedAt", "\"\"")]
    public async Task Another_text_is_a_400_that_names_the_member(string member, string value)
    {
        await using var shop = await WithDeliveries();

        var response = await shop.Client().PostAsync(
            "/deliveries/v1", Shop.Json(With(member, JsonNode.Parse(value))), TestContext.Current.CancellationToken);

        Assert.Equal([member], (await Shop.Problem(response, 400))["errors"]!.AsObject().Select(error => error.Key));
    }

    [Fact]
    public async Task A_member_left_out_is_a_400_that_names_it()
    {
        await using var shop = await WithDeliveries();
        var body = JsonNode.Parse(Full)!.AsObject();
        body.Remove("shippedAt");

        var response = await shop.Client().PostAsync("/deliveries/v1", Shop.Json(body.ToJsonString()), TestContext.Current.CancellationToken);

        Assert.Equal(["shippedAt"], (await Shop.Problem(response, 400))["errors"]!.AsObject().Select(error => error.Key));
    }

    [Fact]
    public async Task The_OpenAPI_document_describes_each_type_in_place()
    {
        await using var shop = await WithDeliveries();

        var document = await shop.Client().GetFromJsonAsync<JsonObject>("/openapi/current.json", TestContext.Current.CancellationToken);
        var schemas = document!["components"]!["schemas"]!.AsObject();
        var delivery = schemas.Single(schema => schema.Key.EndsWith(".Delivery")).Value!["properties"]!;

        Assert.Equal("""{"type":"string","format":"date-time"}""", delivery["shippedAt"]!.ToJsonString());
        Assert.Equal("""{"type":"string","format":"date-time"}""", delivery["signedAt"]!.ToJsonString());
        Assert.Equal("""{"type":"string","format":"date-time-local"}""", delivery["arrivesAt"]!.ToJsonString());
        Assert.Equal("""{"type":"string","format":"date"}""", delivery["dueOn"]!.ToJsonString());
        Assert.Equal("""{"type":"string","format":"time-local"}""", delivery["opensAt"]!.ToJsonString());
        Assert.Equal("""{"type":"string","format":"duration"}""", delivery["warranty"]!.ToJsonString());
        Assert.Equal("""{"type":"string"}""", delivery["travel"]!.ToJsonString());
        Assert.Equal("""{"type":["null","string"],"format":"date-time"}""", delivery["returnedAt"]!.ToJsonString());
        Assert.Equal("""{"type":["null","string"],"format":"duration"}""", delivery["returnBy"]!.ToJsonString());
        Assert.Equal("""{"type":"array","items":{"type":"string","format":"date"}}""", delivery["days"]!.ToJsonString());
        Assert.Equal("""{"type":"array","items":{"type":["null","string"],"format":"date-time"}}""", delivery["stops"]!.ToJsonString());
        Assert.Equal(
            """{"type":"object","additionalProperties":{"type":"string","format":"time-local"}}""", delivery["closings"]!.ToJsonString());
        Assert.Equal("""{"type":"string","format":"date-time"}""", schemas.Single(schema => schema.Key.EndsWith(".PlacedAt")).Value!.ToJsonString());
        Assert.DoesNotContain(schemas, schema => schema.Key.StartsWith("NodaTime"));
    }

    private static Task<Shop> WithDeliveries() => Shop.Started(app => app.MapPost(1, "/deliveries", (Delivery delivery) => delivery));

    private static async Task<string> Sent(Shop shop, string body)
    {
        var response = await shop.Client().PostAsync("/deliveries/v1", Shop.Json(body), TestContext.Current.CancellationToken);

        return (await response.Content.ReadFromJsonAsync<JsonObject>(TestContext.Current.CancellationToken))!.ToJsonString();
    }

    private static string With(string member, JsonNode? value, string? other = null, JsonNode? otherValue = null)
    {
        var body = JsonNode.Parse(Full)!.AsObject();
        body[member] = value;
        if (other is not null)
            body[other] = otherValue;

        return body.ToJsonString();
    }

    public readonly record struct PlacedAt(Instant Value) : ValueObject<Instant>;

    public sealed record Delivery(
        Instant ShippedAt,
        OffsetDateTime SignedAt,
        LocalDateTime ArrivesAt,
        LocalDate DueOn,
        LocalTime OpensAt,
        Period Warranty,
        Period Reaction,
        Duration Travel,
        Instant? ReturnedAt,
        Period? ReturnBy,
        PlacedAt PlacedAt,
        LocalDate[] Days,
        IReadOnlyList<Instant?> Stops,
        IReadOnlyDictionary<string, LocalTime> Closings);
}
