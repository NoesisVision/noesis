using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using NoesisVision.TechToolkit.Application;
using NoesisVision.TechToolkit.Cancellation;
using NoesisVision.TechToolkit.Domain;
using NoesisVision.TechToolkit.Errors;
using NoesisVision.TechToolkit.Json;
using NoesisVision.TechToolkit.Validation;

namespace NoesisVision.TechToolkit.Tests;

public sealed class ErrorHandlingTests
{
    private const string Rfc9110 = "https://tools.ietf.org/html/rfc9110#section-";

    [Theory]
    [InlineData("/broken", 500, "urn:shop:problems:inconsistent-data")]
    [InlineData("/corrupted", 500, "urn:shop:problems:inconsistent-data")]
    [InlineData("/mistaken", 500, Rfc9110 + "15.6.1")]
    [InlineData("/closed", 422, "urn:shop:problems:operation-refused")]
    [InlineData("/negative", 400, "urn:shop:problems:validation")]
    [InlineData("/missing", 404, "urn:shop:problems:not-found")]
    [InlineData("/missing/query", 404, "urn:shop:problems:not-found")]
    [InlineData("/overdrawn", 409, "urn:shop:problems:insufficient-funds")]
    [InlineData("/unexpected", 500, Rfc9110 + "15.6.1")]
    [InlineData("/unknown", 404, Rfc9110 + "15.5.5")]
    public async Task Every_failure_is_a_problem_that_names_its_kind_and_its_request(
        string path, int status, string type)
    {
        await using var app = await Started(Environments.Production);

        var response = await app.GetTestClient().GetAsync(path, TestContext.Current.CancellationToken);

        var problem = await ProblemOf(response, status);
        Assert.Equal(type, problem.GetProperty("type").GetString());
        Assert.False(problem.TryGetProperty("detail", out _));
        Assert.Equal(path, problem.GetProperty("instance").GetString());
        Assert.NotEmpty(problem.GetProperty("requestId").GetString()!);
        Assert.Matches("^[0-9a-f]{32}$", problem.GetProperty("traceId").GetString());
        Assert.False(problem.TryGetProperty("exception", out _));
    }

    [Theory]
    [InlineData("/closed", 422, "order-closed", LogLevel.Information, "A request failed (operation-refused, order-closed): The order is closed.")]
    [InlineData("/negative", 400, null, LogLevel.Information, "A request failed (validation, amount-not-positive): The order is for -1.")]
    [InlineData("/broken", 500, null, LogLevel.Error, "A request failed (impossible-state): The order is empty.")]
    [InlineData("/corrupted", 500, null, LogLevel.Error, "A request failed (corrupted-data): The data of Order '7' is corrupted: The order is empty.")]
    [InlineData("/mistaken", 500, null, LogLevel.Error, "A request failed (design-error): The order is unknown.")]
    public async Task Only_the_log_says_why_the_request_failed(string path, int status, string? code, LogLevel level, string logged)
    {
        await using var app = await Started(Environments.Production);

        var response = await app.GetTestClient().GetAsync(path, TestContext.Current.CancellationToken);

        var problem = await ProblemOf(response, status);
        Assert.Equal(code, problem.TryGetProperty("code", out var given) ? given.GetString() : null);
        Assert.DoesNotContain("The order is", problem.GetRawText());
        Assert.Contains((level, logged), app.Services.GetRequiredService<LoggedMessages>());
    }

    [Fact]
    public Task An_invalid_value_has_its_code_under_the_empty_name() =>
        ErrorsAre("/negative", """{"":["amount-not-positive"]}""");

    [Fact]
    public async Task Only_the_log_names_the_resource_that_is_missing()
    {
        await using var app = await Started(Environments.Production);

        await app.GetTestClient().GetAsync("/missing", TestContext.Current.CancellationToken);

        Assert.Contains(
            (LogLevel.Information, "A request failed (not-found): Order '7' was not found."),
            app.Services.GetRequiredService<LoggedMessages>());
    }

    [Theory]
    [InlineData("/lost/")]
    [InlineData("/closed/")]
    [InlineData("/broken/")]
    [InlineData("/invalid/")]
    public async Task Text_of_the_client_starts_no_line_of_the_log(string path)
    {
        await using var app = await Started(Environments.Production);

        await app.GetTestClient().GetAsync(path + "7%0Afail: forged%1B[31m%E2%80%AE", TestContext.Current.CancellationToken);

        Assert.Contains("7�fail: forged�[31m�", Assert.Single(app.Services.GetRequiredService<LoggedMessages>(),
            logged => IsOfTheToolkit(logged.Message)).Message);
    }

    [Fact]
    public async Task A_name_that_the_client_chose_starts_no_line_of_the_log()
    {
        await using var app = await Started(Environments.Production);

        await app.GetTestClient().PostAsync("/products",
            new StringContent("""{ "SKU_Code": 1, "taxes": { "a\nfail: forged": "one" } }""", Encoding.UTF8, "application/json"),
            TestContext.Current.CancellationToken);

        Assert.Equal("A request failed (unreadable-request): taxes['a�fail: forged']: unreadable", LoggedByTheToolkit(app));
    }

    [Theory]
    [InlineData("/numbered/44051401359x", "A request failed (unreadable-request): id: unreadable")]
    [InlineData("/paged?pageSize=44051401359", "A request failed (unreadable-request): pageSize: unreadable")]
    [InlineData("/paged", "A request failed (unreadable-request): pageSize: required")]
    [InlineData("/doubled", "A request failed (validation): Input validation failed. Lines: required; lines: invalid")]
    public async Task A_refused_input_is_logged_as_members_and_codes_without_its_values(string path, string logged)
    {
        await using var app = await Started(Environments.Production);

        await app.GetTestClient().GetAsync(path, TestContext.Current.CancellationToken);

        Assert.Equal(logged, LoggedByTheToolkit(app));
    }

    [Fact]
    public async Task A_body_that_cannot_be_read_as_a_whole_is_logged_as_its_code()
    {
        await using var app = await Started(Environments.Production);

        await app.GetTestClient().PostAsync("/orders",
            new StringContent("{", Encoding.UTF8, "application/json"), TestContext.Current.CancellationToken);

        Assert.Equal("A request failed (unreadable-request): unreadable", LoggedByTheToolkit(app));
    }

    [Fact]
    public async Task Text_of_the_client_is_cut_in_the_log()
    {
        await using var app = await Started(Environments.Production);

        await app.GetTestClient().GetAsync("/lost/" + new string('7', 5000), TestContext.Current.CancellationToken);

        var logged = Assert.Single(app.Services.GetRequiredService<LoggedMessages>(), logged => IsOfTheToolkit(logged.Message));
        Assert.EndsWith("777…", logged.Message);
        Assert.InRange(logged.Message.Length, 500, 600);
    }

    [Theory]
    [InlineData("Development")]
    [InlineData("Production")]
    public async Task A_body_that_cannot_be_read_is_a_validation_problem_that_names_the_member_and_no_type(string environment)
    {
        await using var app = await Started(environment);

        var response = await app.GetTestClient().PostAsync("/orders",
            new StringContent("{\n\"quantity\": \"two\" }", Encoding.UTF8, "application/json"),
            TestContext.Current.CancellationToken);

        var problem = await ProblemOf(response, 400);
        Assert.Equal("urn:shop:problems:validation", problem.GetProperty("type").GetString());
        Assert.Equal("""{"quantity":["unreadable"]}""", problem.GetProperty("errors").GetRawText());
    }

    [Fact]
    public async Task A_value_that_its_value_object_refuses_carries_its_code_and_only_the_log_says_why()
    {
        await using var app = await Started(Environments.Production, builder => builder.Services.ConfigureHttpJsonOptions(
            json => json.SerializerOptions.Converters.Add(new ValueObjectJsonConverterFactory())));

        var response = await app.GetTestClient().PostAsync("/returns",
            new StringContent("""{ "reason": "" }""", Encoding.UTF8, "application/json"),
            TestContext.Current.CancellationToken);

        var problem = await ProblemOf(response, 400);
        Assert.Equal("""{"reason":["reason-without-text"]}""", problem.GetProperty("errors").GetRawText());
        Assert.Contains(
            (LogLevel.Information, "A request failed (unreadable-request): reason: reason-without-text. A reason has text."),
            app.Services.GetRequiredService<LoggedMessages>());
    }

    [Theory]
    [InlineData("""{ "SKU_Code": "one", "taxes": {} }""", """{"SKU_Code":["unreadable"]}""")]
    [InlineData("""{ "SKU_Code": 1, "taxes": { "Tax.Rate": "one" } }""", """{"taxes['Tax.Rate']":["unreadable"]}""")]
    [InlineData("{", """{"":["unreadable"]}""")]
    public async Task A_body_that_cannot_be_read_names_the_member_as_the_json_does(string body, string errors)
    {
        await using var app = await Started(Environments.Production);

        var response = await app.GetTestClient().PostAsync("/products",
            new StringContent(body, Encoding.UTF8, "application/json"), TestContext.Current.CancellationToken);

        Assert.Equal(errors, Unescaped((await ProblemOf(response, 400)).GetProperty("errors")));
    }

    [Theory]
    [InlineData("/numbered/seven", """{"id":["unreadable"]}""")]
    [InlineData("/paged", """{"pageSize":["required"]}""")]
    [InlineData("/paged?pageSize=ten", """{"pageSize":["unreadable"]}""")]
    [InlineData("/renamed", """{"page_size":["required"]}""")]
    [InlineData("/searched", """{"pageSize":["required"]}""")]
    [InlineData("/searched?pageSize=1&s=x", """{"s":["unreadable"]}""")]
    public Task A_parameter_that_cannot_be_read_has_the_name_that_the_client_writes(string path, string errors) =>
        ErrorsAre(path, errors);

    [Fact]
    public Task Text_of_the_client_does_not_choose_the_name() =>
        ErrorsAre("/numbered/7%20total%22%20from%20%22y", """{"id":["unreadable"]}""");

    [Theory]
    [InlineData("/priced")]
    [InlineData("/priced/by-the-endpoint")]
    [InlineData("/priced/by-a-handler-of-the-application")]
    public Task A_member_that_a_rule_refuses_has_its_name_in_json(string path) =>
        ErrorsAre(path, """{"lines[0].unitPrice":["invalid"]}""");

    [Fact]
    public Task Codes_of_members_with_one_name_in_json_come_together() =>
        ErrorsAre("/doubled", """{"lines":["required","invalid"]}""");

    [Fact]
    public async Task A_validation_problem_keeps_the_type_that_the_application_gives_it()
    {
        await using var app = await Started(Environments.Production);

        var response = await app.GetTestClient().GetAsync("/priced/closed", TestContext.Current.CancellationToken);

        Assert.Equal("urn:shop:problems:price-list-closed", (await ProblemOf(response, 400)).GetProperty("type").GetString());
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task The_application_can_add_to_every_problem(bool beforeTheToolkit)
    {
        void AddTheShop(WebApplicationBuilder builder) => builder.Services.Configure<ProblemDetailsOptions>(options =>
            options.CustomizeProblemDetails = context => context.ProblemDetails.Extensions["shop"] = 7);
        await using var app = beforeTheToolkit
            ? await Started(Environments.Production, before: AddTheShop)
            : await Started(Environments.Production, AddTheShop);

        var problem = await ProblemOf(await app.GetTestClient().GetAsync("/closed", TestContext.Current.CancellationToken), 422);

        Assert.Equal(7, problem.GetProperty("shop").GetInt32());
        Assert.Equal("urn:shop:problems:operation-refused", problem.GetProperty("type").GetString());
        Assert.Equal("/closed", problem.GetProperty("instance").GetString());
    }

    private static async Task ErrorsAre(string path, string errors)
    {
        await using var app = await Started(Environments.Production);

        var response = await app.GetTestClient().GetAsync(path, TestContext.Current.CancellationToken);

        Assert.Equal(errors, Unescaped((await ProblemOf(response, 400)).GetProperty("errors")));
    }

    [Fact]
    public async Task A_value_object_of_the_wrong_type_is_unreadable_under_the_name_of_its_member()
    {
        await using var app = await Started(Environments.Production, builder => builder.Services.ConfigureHttpJsonOptions(
            json => json.SerializerOptions.Converters.Add(new ValueObjectJsonConverterFactory())));

        var response = await app.GetTestClient().PostAsync("/returns",
            new StringContent("""{ "reason": 7 }""", Encoding.UTF8, "application/json"),
            TestContext.Current.CancellationToken);

        var problem = await ProblemOf(response, 400);
        Assert.Equal("""{"reason":["unreadable"]}""", problem.GetProperty("errors").GetRawText());
    }

    [Fact]
    public async Task In_development_a_problem_shows_the_exception()
    {
        await using var app = await Started(Environments.Development);

        var response = await app.GetTestClient().GetAsync("/unexpected", TestContext.Current.CancellationToken);

        var exception = (await ProblemOf(response, 500)).GetProperty("exception");
        Assert.Equal("System.InvalidOperationException", exception.GetProperty("type").GetString());
        Assert.Equal("The till is closed.", exception.GetProperty("message").GetString());
        Assert.NotEqual(0, exception.GetProperty("stackTrace").GetArrayLength());
    }

    [Fact]
    public async Task A_client_that_rules_out_json_gets_the_status_without_a_body()
    {
        await using var app = await Started(Environments.Production);
        using var request = new HttpRequestMessage(HttpMethod.Get, "/missing") { Headers = { { "Accept", "text/html" } } };

        var response = await app.GetTestClient().SendAsync(request, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Empty(await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
    }

    [Theory]
    [InlineData("/unavailable", "urn:shop:problems:service-unavailable", "5")]
    [InlineData("/timed-out", "urn:shop:problems:outcome-unknown", null)]
    [InlineData("/busy", "urn:shop:problems:service-unavailable", "5")]
    public async Task A_failure_that_can_pass_is_a_503_that_says_whether_to_retry_and_is_logged_once(string path, string type, string? retryAfter)
    {
        await using var app = await Started(Environments.Production, builder => builder.Services.AddRetryRule(
            exception => exception is NotSupportedException ? Retry.Later : Retry.Unknown));

        var response = await app.GetTestClient().GetAsync(path, TestContext.Current.CancellationToken);

        var problem = await ProblemOf(response, 503);
        Assert.Equal(type, problem.GetProperty("type").GetString());
        Assert.Equal(retryAfter, response.Headers.RetryAfter?.ToString());
        Assert.DoesNotContain("The bank", problem.GetRawText());
        Assert.Single(app.Services.GetRequiredService<LoggedErrors>());
    }

    [Fact]
    public async Task Only_a_server_fault_is_logged_as_an_error_and_only_once()
    {
        await using var app = await Started(Environments.Production);
        var http = app.GetTestClient();

        await http.GetAsync("/closed", TestContext.Current.CancellationToken);
        await http.GetAsync("/broken", TestContext.Current.CancellationToken);
        await http.GetAsync("/corrupted", TestContext.Current.CancellationToken);
        await http.GetAsync("/mistaken", TestContext.Current.CancellationToken);
        await http.GetAsync("/missing", TestContext.Current.CancellationToken);
        await http.GetAsync("/unexpected", TestContext.Current.CancellationToken);

        Assert.Collection(app.Services.GetRequiredService<LoggedErrors>(),
            broken => Assert.IsType<ImpossibleStateError>(broken),
            corrupted => Assert.IsType<CorruptedDataError>(corrupted),
            mistaken => Assert.IsType<DesignError>(mistaken),
            unexpected => Assert.IsType<InvalidOperationException>(unexpected));
    }

    [Fact]
    public async Task Work_that_the_shutdown_cancels_is_a_503_that_asks_to_retry_and_is_logged()
    {
        await using var app = await Started(Environments.Production, builder =>
        {
            builder.Configuration.AddInMemoryCollection([new("Cancellation:ShutdownGracePeriod", "00:00:00")]);
            builder.AddRequestCancellation();
        });

        var waiting = app.GetTestClient().GetAsync("/waiting", TestContext.Current.CancellationToken);
        await app.Services.GetRequiredService<Waiting>().Started.Task.WaitAsync(TestContext.Current.CancellationToken);
        app.Lifetime.StopApplication();

        var response = await waiting;
        Assert.Equal("urn:shop:problems:service-unavailable", (await ProblemOf(response, 503)).GetProperty("type").GetString());
        Assert.Equal("1", response.Headers.RetryAfter?.ToString());
        Assert.IsAssignableFrom<OperationCanceledException>(Assert.Single(app.Services.GetRequiredService<LoggedErrors>()));
    }

    [Fact]
    public async Task A_cancellation_that_neither_the_client_nor_the_shutdown_caused_is_a_500()
    {
        await using var app = await Started(Environments.Production);

        var response = await app.GetTestClient().GetAsync("/cancelled", TestContext.Current.CancellationToken);

        await ProblemOf(response, 500);
    }

    private static bool IsOfTheToolkit(string message) =>
        message.StartsWith("A request failed ");

    private static async Task<WebApplication> Started(
        string environment, Action<WebApplicationBuilder>? configure = null, Action<WebApplicationBuilder>? before = null)
    {
        var builder = WebApplication.CreateBuilder(new WebApplicationOptions { EnvironmentName = environment });
        builder.WebHost.UseTestServer();
        builder.Logging.ClearProviders();
        builder.Services
            .AddSingleton<Waiting>()
            .AddSingleton<LoggedErrors>()
            .AddSingleton<LoggedMessages>()
            .AddSingleton<ILoggerProvider, TestLoggerProvider>();
        before?.Invoke(builder);
        builder.AddErrorHandling("urn:shop:problems:");
        builder.Services.AddExceptionHandler<PriceRefusedHandler>();
        configure?.Invoke(builder);

        var app = builder.Build();
        app.UseErrorHandling();
        app.MapGet("/broken", IResult () => throw new ImpossibleStateError("The order is empty."));
        app.MapGet("/corrupted", IResult () => throw new CorruptedDataError("Order", 7, new ImpossibleStateError("The order is empty.")));
        app.MapGet("/mistaken", IResult () => throw new DesignError("The order is unknown."));
        app.MapGet("/negative", IResult () => throw new InvalidValueError("The order is for -1.", code: "amount-not-positive"));
        app.MapGet("/closed", IResult () => throw new OrderClosed());
        app.MapGet("/missing", IResult () => throw new NotFoundException("Order", 7));
        app.MapGet("/missing/query", () => TypedResults.Problem(Problems.NotFound()));
        app.MapGet("/lost/{id}", IResult (string id) => throw new NotFoundException("Order", id));
        app.MapGet("/closed/{id}", IResult (string id) => throw new OperationRefusedError($"Order {id} is closed.", code: "order-closed"));
        app.MapGet("/broken/{id}", IResult (string id) => throw new ImpossibleStateError($"Order {id} is empty."));
        app.MapGet("/invalid/{id}", IResult (string id) =>
            throw new InputValidationException(new Dictionary<string, string[]> { ["id"] = ["invalid"] }, $"{id} is no order."));
        app.MapGet("/numbered/{id}", (int id) => id);
        app.MapGet("/overdrawn", () => TypedResults.Problem(type: "insufficient-funds", statusCode: 409));
        app.MapGet("/unexpected", IResult () => throw new InvalidOperationException("The till is closed."));
        app.MapGet("/unavailable", IResult () => throw new TemporaryError("The bank does not answer."));
        app.MapGet("/timed-out", IResult () => throw new TimeoutException("The bank did not answer in time."));
        app.MapGet("/busy", IResult () => throw new NotSupportedException("The bank is busy."));
        app.MapGet("/cancelled", IResult () => throw new OperationCanceledException());
        app.MapGet("/waiting", async (CancellationProvider cancellation, Waiting waiting) =>
        {
            waiting.Started.SetResult();
            await Task.Delay(Timeout.Infinite, cancellation.Token);
        });
        app.MapPost("/orders", (OrderLine line) => line);
        app.MapPost("/products", (Product product) => product);
        app.MapGet("/paged", (int pageSize) => pageSize);
        app.MapGet("/searched", ([AsParameters] Search search) => search);
        app.MapGet("/renamed", ([FromQuery(Name = "page_size")] int pageSize) => pageSize);
        app.MapGet("/priced/by-the-endpoint", () => TypedResults.ValidationProblem(
            new Dictionary<string, string[]> { ["Lines[0].UnitPrice"] = ["invalid"] }));
        app.MapGet("/priced/by-a-handler-of-the-application", IResult () => throw new PriceRefused());
        app.MapGet("/priced/closed", () => TypedResults.ValidationProblem(
            new Dictionary<string, string[]> { ["Lines"] = ["invalid"] }, type: "price-list-closed"));
        app.MapGet("/priced", IResult () => throw new InputValidationException(
            new Dictionary<string, string[]> { ["Lines[0].UnitPrice"] = ["invalid"] }));
        app.MapGet("/doubled", IResult () => throw new InputValidationException(
            new Dictionary<string, string[]> { ["Lines"] = ["required"], ["lines"] = ["invalid"] }));
        app.MapPost("/returns", (OrderReturn _) => TypedResults.NoContent());
        await app.StartAsync(TestContext.Current.CancellationToken);

        return app;
    }

    private static string LoggedByTheToolkit(WebApplication app) =>
        Assert.Single(app.Services.GetRequiredService<LoggedMessages>(), logged => IsOfTheToolkit(logged.Message)).Message;

    private static string Unescaped(JsonElement errors) => errors.GetRawText().Replace("\\u0027", "'");

    private static async Task<JsonElement> ProblemOf(HttpResponseMessage response, int status)
    {
        Assert.Equal(status, (int)response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>(TestContext.Current.CancellationToken);
        Assert.Equal(status, problem.GetProperty("status").GetInt32());

        return problem;
    }

    private sealed class OrderClosed() : OperationRefusedError("The order is closed.", code: "order-closed");

    private sealed class PriceRefused : Exception;

    private sealed class PriceRefusedHandler(IProblemDetailsService problems) : IExceptionHandler
    {
        public async ValueTask<bool> TryHandleAsync(HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
        {
            if (exception is not PriceRefused)
                return false;

            await problems.WriteProblem(httpContext, exception, new HttpValidationProblemDetails(
                new Dictionary<string, string[]> { ["Lines[0].UnitPrice"] = ["invalid"] }) { Status = 400 });
            return true;
        }
    }

    private sealed record OrderLine(int Quantity);

    private sealed record Search(int PageSize, [FromQuery(Name = "s")] int? Size);

    private sealed record Product([property: JsonPropertyName("SKU_Code")] int Sku, Dictionary<string, int> Taxes);

    private sealed record OrderReturn(Reason Reason);

    public readonly record struct Reason : ValueObject<string>
    {
        public string Value
        {
            get;
            init => field = value.Length > 0
                ? value
                : throw new InvalidValueError("A reason has text.", code: "reason-without-text");
        }

        public Reason(string value) => Value = value;
    }

    private sealed class Waiting
    {
        public TaskCompletionSource Started { get; } = new();
    }

    private sealed class LoggedErrors : ConcurrentQueue<Exception?>;

    private sealed class LoggedMessages : ConcurrentQueue<(LogLevel Level, string Message)>;

    private sealed class TestLoggerProvider(LoggedErrors errors, LoggedMessages messages) : ILoggerProvider, ILogger
    {
        public ILogger CreateLogger(string categoryName) => this;

        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => logLevel >= LogLevel.Information;

        public void Log<TState>(
            LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
        {
            messages.Enqueue((logLevel, formatter(state, exception)));
            if (logLevel >= LogLevel.Error)
                errors.Enqueue(exception);
        }

        public void Dispose()
        {
        }
    }
}
