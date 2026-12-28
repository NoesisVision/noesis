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
using NoesisVision.TechToolkit.Errors;

namespace NoesisVision.TechToolkit.Tests;

public sealed class ErrorHandlingTests
{
    private const string Rfc9110 = "https://tools.ietf.org/html/rfc9110#section-";

    [Theory]
    [InlineData("/refused", 422, "urn:shop:problems:business-rule", "The order is empty.")]
    [InlineData("/closed", 422, "urn:shop:problems:business-rule", "The order is closed.")]
    [InlineData("/missing", 404, "urn:shop:problems:not-found", "Order '7' was not found.")]
    [InlineData("/missing/query", 404, "urn:shop:problems:not-found", "Order '7' was not found.")]
    [InlineData("/overdrawn", 409, "urn:shop:problems:insufficient-funds", null)]
    [InlineData("/unexpected", 500, Rfc9110 + "15.6.1", null)]
    [InlineData("/unknown", 404, Rfc9110 + "15.5.5", null)]
    public async Task Every_failure_is_a_problem_that_names_its_kind_and_its_request(
        string path, int status, string type, string? detail)
    {
        await using var app = await Started(Environments.Production);

        var response = await app.GetTestClient().GetAsync(path, TestContext.Current.CancellationToken);

        var problem = await ProblemOf(response, status);
        Assert.Equal(type, problem.GetProperty("type").GetString());
        Assert.Equal(detail, problem.TryGetProperty("detail", out var found) ? found.GetString() : null);
        Assert.Equal(path, problem.GetProperty("instance").GetString());
        Assert.NotEmpty(problem.GetProperty("requestId").GetString()!);
        Assert.Matches("^[0-9a-f]{32}$", problem.GetProperty("traceId").GetString());
        Assert.False(problem.TryGetProperty("exception", out _));
    }

    [Fact]
    public async Task A_refusal_carries_its_code()
    {
        await using var app = await Started(Environments.Production);

        var response = await app.GetTestClient().GetAsync("/closed", TestContext.Current.CancellationToken);

        Assert.Equal("order-closed", (await ProblemOf(response, 422)).GetProperty("code").GetString());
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
        Assert.Equal("""{"quantity":["The value cannot be read."]}""", problem.GetProperty("errors").GetRawText());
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

    private static async Task<WebApplication> Started(string environment, Action<WebApplicationBuilder>? configure = null)
    {
        var builder = WebApplication.CreateBuilder(new WebApplicationOptions { EnvironmentName = environment });
        builder.WebHost.UseTestServer();
        builder.Logging.ClearProviders();
        builder.Services
            .AddSingleton<Waiting>()
            .AddSingleton<LoggedErrors>()
            .AddSingleton<ILoggerProvider, ErrorLoggerProvider>();
        builder.AddErrorHandling("urn:shop:problems:");
        configure?.Invoke(builder);

        var app = builder.Build();
        app.UseErrorHandling();
        app.MapGet("/refused", IResult () => throw new DomainError("The order is empty."));
        app.MapGet("/closed", IResult () => throw new OrderClosed());
        app.MapGet("/missing", IResult () => throw new NotFoundException("Order", 7));
        app.MapGet("/missing/query", () => TypedResults.Problem(Problems.NotFound("Order", 7)));
        app.MapGet("/overdrawn", () => TypedResults.Problem(type: "insufficient-funds", statusCode: 409));
        app.MapGet("/unexpected", IResult () => throw new InvalidOperationException("The till is closed."));
        app.MapGet("/cancelled", IResult () => throw new OperationCanceledException());
        app.MapGet("/waiting", async (CancellationProvider cancellation, Waiting waiting) =>
        {
            waiting.Started.SetResult();
            await Task.Delay(Timeout.Infinite, cancellation.Token);
        });
        app.MapPost("/orders", (OrderLine line) => line);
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

    private sealed class OrderClosed() : DomainError("The order is closed.", code: "order-closed");

    private sealed record OrderLine(int Quantity);

    private sealed class Waiting
    {
        public TaskCompletionSource Started { get; } = new();
    }

    private sealed class LoggedErrors : ConcurrentQueue<Exception?>;

    private sealed class ErrorLoggerProvider(LoggedErrors errors) : ILoggerProvider, ILogger
    {
        public ILogger CreateLogger(string categoryName) => this;

        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => logLevel >= LogLevel.Error;

        public void Log<TState>(
            LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
        {
            if (IsEnabled(logLevel))
                errors.Enqueue(exception);
        }

        public void Dispose()
        {
        }
    }
}
