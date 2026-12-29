using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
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
    [InlineData("/refused", 422, "urn:shop:problems:unfixable-domain-error")]
    [InlineData("/closed", 422, "urn:shop:problems:business-rule")]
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
    [InlineData("/closed", "order-closed", LogLevel.Information, "The domain refused a request with the code order-closed: The order is closed.")]
    [InlineData("/refused", "order-empty", LogLevel.Warning, "The domain refused a request that the client cannot fix, with the code order-empty: The order is empty.")]
    public async Task A_refusal_carries_its_code_and_only_the_log_says_why(string path, string code, LogLevel level, string logged)
    {
        await using var app = await Started(Environments.Production);

        var response = await app.GetTestClient().GetAsync(path, TestContext.Current.CancellationToken);

        Assert.Equal(code, (await ProblemOf(response, 422)).GetProperty("code").GetString());
        Assert.DoesNotContain("The order is", await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
        Assert.Contains((level, logged), app.Services.GetRequiredService<LoggedMessages>());
    }

    [Fact]
    public async Task Only_the_log_names_the_resource_that_is_missing()
    {
        await using var app = await Started(Environments.Production);

        await app.GetTestClient().GetAsync("/missing", TestContext.Current.CancellationToken);

        Assert.Contains(
            (LogLevel.Information, "A request names a resource that does not exist: Order '7' was not found."),
            app.Services.GetRequiredService<LoggedMessages>());
    }

    [Theory]
    [InlineData("/lost/")]
    [InlineData("/closed/")]
    [InlineData("/refused/")]
    [InlineData("/invalid/")]
    [InlineData("/numbered/")]
    public async Task Text_of_the_client_starts_no_line_of_the_log(string path)
    {
        await using var app = await Started(Environments.Production);

        await app.GetTestClient().GetAsync(path + "7%0Afail: forged%1B[31m%E2%80%AE", TestContext.Current.CancellationToken);

        Assert.Contains("7�fail: forged�[31m�", Assert.Single(app.Services.GetRequiredService<LoggedMessages>(),
            logged => IsOfTheToolkit(logged.Message)).Message);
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
            (LogLevel.Information, "A request cannot be read: reason: A reason has text."),
            app.Services.GetRequiredService<LoggedMessages>());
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

    [Fact]
    public async Task Only_a_server_fault_is_logged_as_an_error()
    {
        await using var app = await Started(Environments.Production);
        var http = app.GetTestClient();

        await http.GetAsync("/refused", TestContext.Current.CancellationToken);
        await http.GetAsync("/missing", TestContext.Current.CancellationToken);
        await http.GetAsync("/unexpected", TestContext.Current.CancellationToken);

        Assert.IsType<InvalidOperationException>(Assert.Single(app.Services.GetRequiredService<LoggedErrors>()));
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
        message.StartsWith("A request ") || message.StartsWith("The domain ") || message.StartsWith("The input ");

    private static async Task<WebApplication> Started(string environment, Action<WebApplicationBuilder>? configure = null)
    {
        var builder = WebApplication.CreateBuilder(new WebApplicationOptions { EnvironmentName = environment });
        builder.WebHost.UseTestServer();
        builder.Logging.ClearProviders();
        builder.Services
            .AddSingleton<Waiting>()
            .AddSingleton<LoggedErrors>()
            .AddSingleton<LoggedMessages>()
            .AddSingleton<ILoggerProvider, TestLoggerProvider>();
        builder.AddErrorHandling("urn:shop:problems:");
        configure?.Invoke(builder);

        var app = builder.Build();
        app.UseErrorHandling();
        app.MapGet("/refused", IResult () => throw new UnfixableDomainError("The order is empty.", code: "order-empty"));
        app.MapGet("/closed", IResult () => throw new OrderClosed());
        app.MapGet("/missing", IResult () => throw new NotFoundException("Order", 7));
        app.MapGet("/missing/query", () => TypedResults.Problem(Problems.NotFound()));
        app.MapGet("/lost/{id}", IResult (string id) => throw new NotFoundException("Order", id));
        app.MapGet("/closed/{id}", IResult (string id) => throw new FixableDomainError($"Order {id} is closed.", code: "order-closed"));
        app.MapGet("/refused/{id}", IResult (string id) => throw new UnfixableDomainError($"Order {id} is empty.", code: "order-empty"));
        app.MapGet("/invalid/{id}", IResult (string id) =>
            throw new InputValidationException(new Dictionary<string, string[]> { ["id"] = ["invalid"] }, $"{id} is no order."));
        app.MapGet("/numbered/{id}", (int id) => id);
        app.MapGet("/overdrawn", () => TypedResults.Problem(type: "insufficient-funds", statusCode: 409));
        app.MapGet("/unexpected", IResult () => throw new InvalidOperationException("The till is closed."));
        app.MapGet("/cancelled", IResult () => throw new OperationCanceledException());
        app.MapGet("/waiting", async (CancellationProvider cancellation, Waiting waiting) =>
        {
            waiting.Started.SetResult();
            await Task.Delay(Timeout.Infinite, cancellation.Token);
        });
        app.MapPost("/orders", (OrderLine line) => line);
        app.MapPost("/returns", (OrderReturn _) => TypedResults.NoContent());
        await app.StartAsync(TestContext.Current.CancellationToken);

        return app;
    }

    private static async Task<JsonElement> ProblemOf(HttpResponseMessage response, int status)
    {
        Assert.Equal(status, (int)response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>(TestContext.Current.CancellationToken);
        Assert.Equal(status, problem.GetProperty("status").GetInt32());

        return problem;
    }

    private sealed class OrderClosed() : FixableDomainError("The order is closed.", code: "order-closed");

    private sealed record OrderLine(int Quantity);

    private sealed record OrderReturn(Reason Reason);

    public readonly record struct Reason : ValueObject<string>
    {
        public string Value
        {
            get;
            init => field = value.Length > 0
                ? value
                : throw new FixableDomainError("A reason has text.", code: "reason-without-text");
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
