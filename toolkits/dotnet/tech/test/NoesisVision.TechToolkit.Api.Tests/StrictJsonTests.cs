using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using NoesisVision.TechToolkit.Api.Endpoints;
using NoesisVision.TechToolkit.Api.Tests.Support;

namespace NoesisVision.TechToolkit.Api.Tests;

public sealed class StrictJsonTests
{
    [Theory]
    [InlineData("{}", "reason")]
    [InlineData("""{ "reason": null }""", "reason")]
    public async Task A_member_left_out_of_a_class_and_a_null_that_is_not_allowed_are_a_400(string body, string member)
    {
        await using var shop = await Shop.Started();

        var response = await shop.Client().PostAsync($"/api/orders/{Guid.NewGuid()}/cancellation/v1", Shop.Json(body),
            TestContext.Current.CancellationToken);

        var errors = (await Shop.Problem(response, 400))["errors"]!.AsObject();
        Assert.Equal([member], errors.Select(error => error.Key));
    }

    [Theory]
    [InlineData("")]
    [InlineData("null")]
    public async Task A_body_left_out_is_a_400_before_the_use_case_runs(string body)
    {
        await using var shop = await Shop.Started(app => app.MapPost<CancelOrder, CancelOrder>(1, "/cancellations"));

        var response = await shop.Client().PostAsync("/cancellations/v1", Shop.Json(body), TestContext.Current.CancellationToken);

        await Shop.Problem(response, 400);
    }

    [Fact]
    public async Task A_number_in_quotes_is_a_400_that_names_the_member()
    {
        await using var shop = await Shop.Started();

        var response = await shop.Client().PostAsync("/api/orders/v2", Shop.Json(
                """{ "customerId": "6f1b1c0e-9d43-4c58-8a39-0b6d5a3d7f10", "lines": [{ "sku": "paper", "quantity": "1", "currency": "EUR" }] }"""),
            TestContext.Current.CancellationToken);

        Assert.Equal("""{"lines[0].quantity":["unreadable"]}""",
            (await Shop.Problem(response, 400))["errors"]!.ToJsonString());
        Assert.Empty(shop.Orders);
    }

    [Theory]
    [InlineData("""{ "delivery": "Express", "delivrey": "Standard" }""", """{"delivrey":["unknown"]}""")]
    [InlineData("""{ "delivrey": "Standard" }""", """{"delivrey":["unknown"]}""")]
    [InlineData("""{ "delivery": "Express", "delivery": "Standard" }""", """{"delivery":["duplicate"]}""")]
    [InlineData("""{ "delivery": "Express", "DELIVERY": "Standard" }""", """{"DELIVERY":["duplicate"]}""")]
    public async Task A_member_the_input_does_not_have_and_one_sent_twice_are_a_400_that_names_it(string body, string errors)
    {
        await using var shop = await Shop.Started(app => app.MapPost(1, "/deliveries", (Shipping shipping) => shipping));

        var response = await shop.Client().PostAsync("/deliveries/v1", Shop.Json(body), TestContext.Current.CancellationToken);

        Assert.Equal(errors, (await Shop.Problem(response, 400))["errors"]!.ToJsonString());
    }

    [Theory]
    [InlineData("\"color\": \"red\"", "unknown", "color")]
    [InlineData("\"sku\": \"ink\"", "duplicate", "sku")]
    public async Task Such_a_member_is_named_with_its_item_of_a_list(string added, string code, string member)
    {
        await using var shop = await Shop.Started();

        var response = await shop.Client().PostAsync("/api/orders/v2", Shop.Json(
                $$"""{ "customerId": "{{Guid.NewGuid()}}", "lines": [{ "sku": "paper", "quantity": 1, "currency": "EUR", {{added}} }] }"""),
            TestContext.Current.CancellationToken);

        Assert.Equal($$"""{"lines[0].{{member}}":["{{code}}"]}""", (await Shop.Problem(response, 400))["errors"]!.ToJsonString());
        Assert.Empty(shop.Orders);
    }

    [Fact]
    public async Task A_key_of_a_dictionary_sent_twice_is_a_400()
    {
        await using var shop = await Shop.Started(app =>
            app.MapPost(1, "/stocks", (Dictionary<string, int> stocks) => stocks));

        var response = await shop.Client().PostAsync("/stocks/v1", Shop.Json("""{ "paper": 1, "paper": 2 }"""),
            TestContext.Current.CancellationToken);

        Assert.Equal("""{"paper":["duplicate"]}""", (await Shop.Problem(response, 400))["errors"]!.ToJsonString());
    }

    [Theory]
    [InlineData("\"Express\"", 200)]
    [InlineData("\"express\"", 200)]
    [InlineData("\"Teleport\"", 400)]
    [InlineData("\"Standard, Express\"", 400)]
    [InlineData("\" Express\"", 400)]
    [InlineData("1", 400)]
    public async Task An_enum_is_read_from_the_name_of_one_member_in_any_case(string delivery, int status)
    {
        await using var shop = await Shop.Started(app => app.MapPost(1, "/deliveries", (Shipping shipping) => shipping));

        var response = await shop.Client().PostAsync("/deliveries/v1", Shop.Json($$"""{ "delivery": {{delivery}} }"""),
            TestContext.Current.CancellationToken);

        Assert.Equal(status, (int)response.StatusCode);
        if (status == 200)
            Assert.Equal("""{"delivery":"Express"}""", await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
        else
            Assert.Equal("""{"delivery":["unreadable"]}""", (await Shop.Problem(response, 400))["errors"]!.ToJsonString());
    }

    [Theory]
    [InlineData("null", 200)]
    [InlineData("\"Standard, Express\"", 400)]
    public async Task An_enum_that_can_be_left_out_is_read_as_strictly(string delivery, int status)
    {
        await using var shop = await Shop.Started(app => app.MapPost(1, "/deliveries", (OptionalShipping shipping) => shipping));

        var response = await shop.Client().PostAsync("/deliveries/v1", Shop.Json($$"""{ "delivery": {{delivery}} }"""),
            TestContext.Current.CancellationToken);

        Assert.Equal(status, (int)response.StatusCode);
    }

    [Fact]
    public async Task An_enum_in_the_query_string_is_read_from_the_exact_name_of_one_member_only()
    {
        await using var shop = await Shop.Started(app => app.MapGet(1, "/deliveries", (Delivery delivery) => delivery));
        using var client = shop.Client();

        Assert.Equal("\"Express\"", await client.GetStringAsync("/deliveries/v1?delivery=Express", TestContext.Current.CancellationToken));
        foreach (var refused in new[]
                 { "express", "1", "7", "Teleport", "Standard,Express", "%20Express", "Express%20", "Standard&delivery=Express" })
        {
            var response = await client.GetAsync($"/deliveries/v1?delivery={refused}", TestContext.Current.CancellationToken);

            Assert.Equal("""{"delivery":["unreadable"]}""", (await Shop.Problem(response, 400))["errors"]!.ToJsonString());
        }
    }

    [Fact]
    public async Task Each_enum_of_a_list_in_the_query_string_is_the_exact_name_of_one_member()
    {
        await using var shop = await Shop.Started(app => app.MapGet(1, "/deliveries", (Delivery[] deliveries) => deliveries));
        using var client = shop.Client();

        Assert.Equal("""["Standard","Express"]""",
            await client.GetStringAsync("/deliveries/v1?deliveries=Standard&deliveries=Express", TestContext.Current.CancellationToken));
        var response = await client.GetAsync("/deliveries/v1?deliveries=Standard,Express", TestContext.Current.CancellationToken);
        Assert.Equal("""{"deliveries":["unreadable"]}""", (await Shop.Problem(response, 400))["errors"]!.ToJsonString());
    }

    [Theory]
    [InlineData("/deliveries/v1?fastest=1", """{"fastest":["unreadable"]}""")]
    [InlineData("/deliveries/v1?fastest=Express&d=1", """{"d":["unreadable"]}""")]
    public async Task An_enum_that_cannot_be_read_has_the_name_in_its_attribute_or_its_own(string path, string errors)
    {
        await using var shop = await Shop.Started(app => app.MapGet(1, "/deliveries", ([AsParameters] Choice choice) => choice));

        var response = await shop.Client().GetAsync(path, TestContext.Current.CancellationToken);

        Assert.Equal(errors, (await Shop.Problem(response, 400))["errors"]!.ToJsonString());
    }

    [Fact]
    public async Task An_enum_left_out_of_the_query_string_is_a_400_that_names_it()
    {
        await using var shop = await Shop.Started(app => app.MapGet(1, "/deliveries", (Delivery delivery) => delivery));

        var response = await shop.Client().GetAsync("/deliveries/v1", TestContext.Current.CancellationToken);

        Assert.Equal("""{"delivery":["required"]}""", (await Shop.Problem(response, 400))["errors"]!.ToJsonString());
    }

    [Fact]
    public async Task A_value_object_in_the_route_is_read_through_its_try_parse()
    {
        await using var shop = await Shop.Started(app => app.MapGet(1, "/customers/{customerId}", (CustomerId customerId) => customerId));
        using var client = shop.Client();
        var customer = Guid.NewGuid();

        Assert.Equal($"\"{customer}\"", await client.GetStringAsync($"/customers/{customer}/v1", TestContext.Current.CancellationToken));
        var response = await client.GetAsync($"/customers/{Guid.Empty}/v1", TestContext.Current.CancellationToken);
        Assert.Equal("""{"customerId":["unreadable"]}""", (await Shop.Problem(response, 400))["errors"]!.ToJsonString());
    }

    [Fact]
    public async Task A_value_object_is_written_as_its_value()
    {
        await using var shop = await Shop.Started();
        var customer = Guid.NewGuid();

        var response = await shop.Client().PostAsync("/api/orders/by-use-case/v1", Shop.Json(
                $$"""{ "customerId": "{{customer}}", "lines": [{ "sku": "paper", "quantity": 1, "currency": "EUR" }] }"""),
            TestContext.Current.CancellationToken);

        Assert.Equal($$"""{"orderId":"{{customer}}"}""", await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
    }

    public enum Delivery
    {
        Standard,
        Express
    }

    public sealed record Shipping(Delivery Delivery);

    public sealed record Choice(Delivery Fastest, [FromQuery(Name = "d")] Delivery? Other);

    public sealed record OptionalShipping(Delivery? Delivery);
}
