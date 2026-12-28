using System.Globalization;
using System.Text.Json.Nodes;
using FluentValidation;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.DependencyInjection;
using NoesisVision.TechToolkit.Api.Endpoints;
using NoesisVision.TechToolkit.Api.Tests.Support;
using NoesisVision.TechToolkit.Application;
using NoesisVision.TechToolkit.Validation;

namespace NoesisVision.TechToolkit.Api.Tests;

public sealed class InputValidationTests
{
    private const string Customer = "6f1b1c0e-9d43-4c58-8a39-0b6d5a3d7f10";

    [Theory]
    [InlineData("/api/orders/v2")]
    [InlineData("/api/orders/by-use-case/v1")]
    public async Task Broken_rules_are_a_400_that_names_each_member_as_the_client_sent_it(string path)
    {
        var errors = await Refused(path,
            $$"""{ "customerId": "{{Customer}}", "lines": [{ "sku": "paper", "quantity": 1, "currency": "EUR" }, { "sku": "in\tk", "quantity": 0, "currency": "EUR" }] }""");

        Assert.Equal(["lines[1].quantity", "lines[1].sku"], errors.Select(error => error.Key).Order(StringComparer.Ordinal));
    }

    [Fact]
    public async Task A_rule_over_the_whole_input_names_the_member_it_blames()
    {
        var errors = await Refused("/api/orders/v2",
            $$"""{ "customerId": "{{Customer}}", "lines": [{ "sku": "paper", "quantity": 1, "currency": "EUR" }, { "sku": "ink", "quantity": 1, "currency": "PLN" }] }""");

        Assert.Equal("""{"lines[1].currency":["mixed-currencies"]}""", errors.ToJsonString());
    }

    [Fact]
    public async Task A_value_object_that_refuses_its_value_is_a_400_with_the_code_of_its_domain_error()
    {
        var errors = await Refused("/api/orders/v2",
            """{ "customerId": "00000000-0000-0000-0000-000000000000", "lines": [{ "sku": "paper", "quantity": 1, "currency": "EUR" }] }""");

        Assert.Equal("""{"customerId":["empty-id"]}""", errors.ToJsonString());
    }

    [Fact]
    public async Task Members_left_out_of_a_struct_are_required_as_the_parameters_of_its_constructor()
    {
        var errors = await Refused("/api/orders/v2", "{}");

        Assert.Equal(["customerId", "lines"], errors.Select(error => error.Key).Order(StringComparer.Ordinal));
        Assert.All(errors, error => Assert.Equal("""["required"]""", error.Value!.ToJsonString()));
    }

    [Fact]
    public async Task Members_left_out_are_required_whatever_the_culture_of_the_server()
    {
        var semicolons = (CultureInfo)CultureInfo.InvariantCulture.Clone();
        semicolons.TextInfo.ListSeparator = ";";
        await using var shop = await Shop.Started(app => ((IApplicationBuilder)app).Use((http, next) =>
        {
            CultureInfo.CurrentUICulture = semicolons;
            return next(http);
        }));

        var response = await shop.Client().PostAsync("/api/orders/v2", Shop.Json("{}"), TestContext.Current.CancellationToken);

        Assert.Equal("""{"customerId":["required"],"lines":["required"]}""",
            (await Shop.Problem(response, 400))["errors"]!.ToJsonString());
    }

    [Fact]
    public async Task Of_many_members_left_out_the_first_are_required()
    {
        await using var shop = await Shop.Started(app => app.MapPost(1, "/registrations", (Registration registration) => registration));

        var response = await shop.Client().PostAsync("/registrations/v1", Shop.Json("{}"), TestContext.Current.CancellationToken);

        Assert.Equal(
            """{"companyRegistrationNumber":["required"],"invoicingAddressStreet":["required"],"invoicingAddressCity":["required"]}""",
            (await Shop.Problem(response, 400))["errors"]!.ToJsonString());
    }

    [Fact]
    public async Task A_member_left_out_of_a_struct_in_a_list_is_named_with_its_item()
    {
        var errors = await Refused("/api/orders/v2",
            $$"""{ "customerId": "{{Customer}}", "lines": [{ "sku": "paper", "quantity": 1 }] }""");

        Assert.Equal(["lines[0].currency"], errors.Select(error => error.Key));
    }

    [Fact]
    public async Task A_null_item_of_a_list_of_structs_is_a_400_that_names_the_item()
    {
        var errors = await Refused("/api/orders/v2", $$"""{ "customerId": "{{Customer}}", "lines": [null] }""");

        Assert.Equal(["lines[0]"], errors.Select(error => error.Key));
    }

    [Fact]
    public async Task A_command_that_no_endpoint_binds_is_validated_before_its_handler_runs()
    {
        await using var shop = await Shop.Started();
        var orderId = Guid.NewGuid();
        shop.Orders.Add(orderId);

        var response = await shop.Client().PostAsync($"/api/orders/{orderId}/cancellation/v1",
            Shop.Json("""{ "reason": "A reason that is much too long" }"""), TestContext.Current.CancellationToken);

        Assert.Equal(["reason"], AssertValidation(await Shop.Problem(response, 400)).Select(error => error.Key));
        Assert.Equal([orderId], shop.Orders);
    }

    [Fact]
    public async Task A_valid_command_reaches_its_handler()
    {
        await using var shop = await Shop.Started();
        var orderId = Guid.NewGuid();
        shop.Orders.Add(orderId);

        var response = await shop.Client().PostAsync($"/api/orders/{orderId}/cancellation/v1",
            Shop.Json("""{ "reason": "Too late" }"""), TestContext.Current.CancellationToken);

        Assert.Equal(204, (int)response.StatusCode);
        Assert.Empty(shop.Orders);
    }

    [Fact]
    public async Task Outside_http_the_errors_name_the_members_as_written_in_csharp()
    {
        await using var shop = await Shop.Started();
        await using var scope = shop.Services.CreateAsyncScope();
        var handler = scope.ServiceProvider.GetRequiredService<CommandHandler<PlaceOrder, OrderPlaced>>();

        var refused = await Assert.ThrowsAsync<InputValidationException>(() => handler.Handle(
            new PlaceOrder(new CustomerId(Guid.NewGuid()), [new OrderLine("paper", 1, "EUR"), new OrderLine("in\tk", 0, "EUR")])));

        Assert.Equal(["Lines[1].Quantity", "Lines[1].Sku"], refused.Errors.Keys.Order(StringComparer.Ordinal));
        Assert.Empty(shop.Orders);
    }

    [Fact]
    public void Every_validator_is_registered_once_as_a_singleton_also_one_nested_in_its_input()
    {
        var services = new ServiceCollection().AddValidators(typeof(Shop).Assembly).AddValidators(typeof(Shop).Assembly);

        Assert.Equal(
            [typeof(CancelOrder.Validator), typeof(OrderLine.Validator), typeof(PlaceOrder.Validator)],
            services.Select(registered => registered.ImplementationType!).OrderBy(type => type.FullName, StringComparer.Ordinal));
        Assert.All(services, registered => Assert.Equal(ServiceLifetime.Singleton, registered.Lifetime));
        Assert.Contains(services, registered => registered.ServiceType == typeof(IValidator<PlaceOrder>));
    }

    private static async Task<JsonObject> Refused(string path, string body)
    {
        await using var shop = await Shop.Started();

        var response = await shop.Client().PostAsync(path, Shop.Json(body), TestContext.Current.CancellationToken);

        var errors = AssertValidation(await Shop.Problem(response, 400));
        Assert.Empty(shop.Orders);
        return errors;
    }

    private static JsonObject AssertValidation(JsonObject problem)
    {
        Assert.Equal("urn:shop:problems:validation", (string?)problem["type"]);

        return problem["errors"]!.AsObject();
    }

    public sealed record Registration(
        string CompanyRegistrationNumber,
        string InvoicingAddressStreet,
        string InvoicingAddressCity,
        string ShippingAddressStreet,
        string ShippingAddressCity);
}
