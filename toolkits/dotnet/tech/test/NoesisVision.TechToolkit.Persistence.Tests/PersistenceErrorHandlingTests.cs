using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Logging;
using Npgsql;
using NoesisVision.TechToolkit.Errors;
using NoesisVision.TechToolkit.Persistence.Errors;
using NoesisVision.TechToolkit.Persistence.Transactions;
using NoesisVision.TechToolkit.Persistence.Tests.Support;

namespace NoesisVision.TechToolkit.Persistence.Tests;

public sealed class PersistenceErrorHandlingTests(Postgres postgres)
{
    private readonly LoggedMessages _logged = new();

    [Fact]
    public async Task A_concurrent_change_is_a_409_that_says_to_repeat_the_request()
    {
        var (response, problem) = await AnswerTo(() => throw new ConcurrentChangeException("Customer", 7));

        Assert.Equal(409, (int)response.StatusCode);
        Assert.Equal("urn:shop:problems:concurrent-change", problem.GetProperty("type").GetString());
        Assert.Equal(
            "Someone else changed the resource first. Nothing was changed; repeat the request.",
            problem.GetProperty("detail").GetString());
    }

    [Fact]
    public async Task The_message_of_a_concurrent_change_cannot_forge_a_line_of_the_log()
    {
        await AnswerTo(() => throw new ConcurrentChangeException("Customer", "7\nforged"));

        var (_, message) = Assert.Single(_logged, entry => entry.Item2.StartsWith("A request failed (concurrent-change)"));
        Assert.Contains("7�forged", message);
    }

    [Fact]
    public async Task A_row_that_exists_is_a_409_that_names_no_table()
    {
        const string insert = "insert into customers (id, name, version) values (@id, 'Ann', 1)";
        var id = Guid.NewGuid();
        await postgres.Execute(insert, new { id });

        var (response, problem) = await AnswerTo(() => postgres.Execute(insert, new { id }));

        Assert.Equal(409, (int)response.StatusCode);
        Assert.Equal("urn:shop:problems:conflict", problem.GetProperty("type").GetString());
        Assert.Equal("The resource already exists.", problem.GetProperty("detail").GetString());
        Assert.DoesNotContain("customers", problem.GetRawText());
        Assert.Contains((LogLevel.Information, "A request failed (conflict): A row exists already, by the constraint customers_pkey."), _logged);
    }

    [Fact]
    public async Task A_transient_failure_is_a_503_that_says_when_to_retry()
    {
        var (response, problem) = await AnswerTo(() => throw new PostgresException(
            "too many connections", "FATAL", "FATAL", PostgresErrorCodes.TooManyConnections));

        Assert.Equal(503, (int)response.StatusCode);
        Assert.Equal("5", response.Headers.RetryAfter?.ToString());
        Assert.Equal("urn:shop:problems:service-unavailable", problem.GetProperty("type").GetString());
    }

    [Fact]
    public async Task A_commit_with_an_unknown_outcome_is_a_503_that_says_to_check_before_repeating()
    {
        var (response, problem) = await AnswerTo(() =>
            throw new CommitOutcomeUnknownException(new NpgsqlException("Exception while reading from stream")));

        Assert.Equal(503, (int)response.StatusCode);
        Assert.Null(response.Headers.RetryAfter);
        Assert.Equal("urn:shop:problems:outcome-unknown", problem.GetProperty("type").GetString());
    }

    public static TheoryData<Exception, Retry> Failures() => new()
    {
        { new ConcurrentChangeException("Customer", 7), Retry.Later },
        { Refused(PostgresErrorCodes.DeadlockDetected), Retry.Later },
        { Refused(PostgresErrorCodes.SerializationFailure), Retry.Later },
        { new NpgsqlException("Exception while reading from stream", new IOException()), Retry.Later },
        { new CommitOutcomeUnknownException(new NpgsqlException("Exception while reading from stream", new IOException())), Retry.OnlyIfIdempotent },
        { Refused(PostgresErrorCodes.UniqueViolation), Retry.Never },
        { Refused(PostgresErrorCodes.UndefinedTable), Retry.Never },
        { Refused(PostgresErrorCodes.NumericValueOutOfRange), Retry.Never },
        { Refused(PostgresErrorCodes.ForeignKeyViolation), Retry.Unknown },
        { Refused(PostgresErrorCodes.QueryCanceled), Retry.Unknown }
    };

    [Theory]
    [MemberData(nameof(Failures), DisableDiscoveryEnumeration = true)]
    public void The_failures_of_the_database_tell_whether_to_repeat_the_work(Exception exception, Retry retry) =>
        Assert.Equal(retry, PersistenceRetryRule.For(exception));

    private static PostgresException Refused(string sqlState) => new("failed", "ERROR", "ERROR", sqlState);

    [Theory]
    [InlineData(PostgresErrorCodes.TransactionResolutionUnknown, true)]
    [InlineData(PostgresErrorCodes.SerializationFailure, false)]
    [InlineData(PostgresErrorCodes.AdminShutdown, false)]
    public void A_commit_that_the_server_answered_has_a_known_outcome(string sqlState, bool unknown) =>
        Assert.Equal(unknown, Commits.LeavesTheOutcomeUnknown(new PostgresException("failed", "ERROR", "ERROR", sqlState)));

    [Fact]
    public void A_commit_that_the_server_did_not_answer_has_an_unknown_outcome() =>
        Assert.True(Commits.LeavesTheOutcomeUnknown(new NpgsqlException("Exception while reading from stream")));

    [Fact]
    public async Task Any_other_failure_of_the_database_is_a_500_without_detail()
    {
        var (response, problem) = await AnswerTo(() => postgres.Execute("select * from no_such_table"));

        Assert.Equal(500, (int)response.StatusCode);
        Assert.False(problem.TryGetProperty("detail", out _));
        Assert.DoesNotContain("no_such_table", problem.GetRawText());
    }

    private async Task<(HttpResponseMessage Response, JsonElement Problem)> AnswerTo(Func<Task> work)
    {
        var builder = WebApplication.CreateBuilder(new WebApplicationOptions { EnvironmentName = "Production" });
        builder.WebHost.UseTestServer();
        builder.Logging.ClearProviders().AddProvider(_logged);
        builder.AddErrorHandling("urn:shop:problems:");
        builder.AddPersistenceErrorHandling();
        await using var app = builder.Build();
        app.UseErrorHandling();
        app.MapGet("/", work);
        await app.StartAsync(TestContext.Current.CancellationToken);

        var response = await app.GetTestClient().GetAsync("/", TestContext.Current.CancellationToken);

        return (response, await response.Content.ReadFromJsonAsync<JsonElement>(TestContext.Current.CancellationToken));
    }
}
