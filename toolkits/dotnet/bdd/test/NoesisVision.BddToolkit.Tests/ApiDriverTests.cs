using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using NoesisVision.TechToolkit;
using NoesisVision.TechToolkit.Application;
using NoesisVision.TechToolkit.Errors;

namespace NoesisVision.BddToolkit.Tests;

public sealed class ApiDriverTests : IAsyncLifetime
{
    private const string Problem = "application/problem+json";

    private static readonly Actor Clerk = Bdd.Actor();
    private static readonly Actor Visitor = Bdd.Actor();
    private static readonly ManualProcess Banking = Bdd.ManualProcess();

    private WebApplication _app = null!;

    private StepContext Context { get; } = new() { Text = "a step", CancellationToken = TestContext.Current.CancellationToken };

    public async ValueTask InitializeAsync()
    {
        var builder = WebApplication.CreateSlimBuilder();
        builder.WebHost.UseTestServer();
        builder.Logging.ClearProviders();
        builder.AddErrorHandling("urn:bank:problems:");
        builder.Services.AddBehaviorsOf(typeof(Bank));
        _app = builder.Build();
        _app.UseErrorHandling();
        var accounts = _app.MapGroup("/accounts");
        accounts.MapPost<string, int>("/");
        accounts.MapPost("/closings", ([FromBody] int _) => Results.NoContent());
        accounts.MapGet("/holder", (HttpRequest request) => Results.Json(request.Headers["X-Actor"].ToString()));
        accounts.MapGet("/untold", () => TypedResults.Problem(
            title: "Operation refused", statusCode: 422, extensions: new Dictionary<string, object?> { ["code"] = "untold" }));
        accounts.MapGet("/missing", IResult () => throw new NotFoundException("Account", 7));
        accounts.MapGet("/invalid", () => TypedResults.ValidationProblem(new Dictionary<string, string[]>
        {
            ["holder"] = ["required"],
            ["lines[0].amount"] = ["too-much", "not-whole"]
        }));
        accounts.MapGet("/negative", IResult () => throw new InvalidValueError("The balance is -1.", code: "negative-balance"));
        accounts.MapGet("/empty", () => Results.NoContent());
        accounts.MapGet("/coin", () => Results.Text("\"Gold\"", "application/json"));
        accounts.MapGet("/text-error", () => Results.Text("No.", statusCode: StatusCodes.Status400BadRequest));
        accounts.MapGet("/malformed", () => Results.Text("{", Problem, statusCode: StatusCodes.Status400BadRequest));
        accounts.MapGet("/array", () => Results.Text("[]", Problem, statusCode: StatusCodes.Status400BadRequest));
        await _app.StartAsync(TestContext.Current.CancellationToken);
    }

    public async ValueTask DisposeAsync() => await _app.DisposeAsync();

    private ApiDriver Driver(JsonSerializerOptions? json = null) => new ApiDriver(_app.GetTestClient(), json)
        .Map(BankBehaviors.Open, holder => Post("/accounts", holder))
        .Map(BankBehaviors.Close, account => Post("/accounts/closings", account))
        .Map(BankBehaviors.Holder, _ => Get("/accounts/holder"))
        .As(Clerk, request => request.Headers.Add("X-Actor", "clerk"));

    private ApiDriver HolderAt(string path) => new ApiDriver(_app.GetTestClient()).Map(BankBehaviors.Holder, _ => Get(path));

    [Fact]
    public async Task ABehaviorRunsThroughAnyDeclarationOfItsMethod() =>
        Assert.Equal(3, await Driver().Execute(BankBehaviors.OpenAgain, "Ann", Context));

    [Fact]
    public async Task ABehaviorWithoutOutputReadsNoBody() =>
        Assert.Equal(new Nothing(), await Driver().Execute(BankBehaviors.Close, 1, Context));

    [Fact]
    public async Task ABehaviorWithOutputFailsOnAResponseWithoutABody()
    {
        var failed = await Assert.ThrowsAsync<ApiRequestFailed>(() => HolderAt("/accounts/empty").Execute(BankBehaviors.Holder, new Nothing(), Context));

        Assert.Equal("\"Holder\" failed at the API level with 204 NoContent: the response has no body for the behavior's output.", failed.Message);
    }

    [Fact]
    public async Task TheOutputIsReadWithTheOptionsGiven()
    {
        var json = new JsonSerializerOptions(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };
        var driver = new ApiDriver(_app.GetTestClient(), json).Map(BankBehaviors.Coin, _ => Get("/accounts/coin"));

        Assert.Equal(Coin.Gold, await driver.Execute(BankBehaviors.Coin, 1L, Context));
    }

    [Fact]
    public async Task ARequestIsMadeWithTheStepItRunsIn()
    {
        var driver = new ApiDriver(_app.GetTestClient()).Map(BankBehaviors.Holder, (Nothing _, StepContext step) =>
        {
            var request = Get("/accounts/holder");
            request.Headers.Add("X-Actor", step.Text);
            return request;
        });

        Assert.Equal("a step", await driver.Execute(BankBehaviors.Holder, new Nothing(), Context));
    }

    [Fact]
    public async Task AStepOfAnActorSendsTheActorsCredentialsAndOfAnotherActorNone()
    {
        var driver = Driver();

        Assert.Equal("clerk", await driver.Execute(BankBehaviors.Holder, new Nothing(), Context with { Actor = Clerk }));
        Assert.Equal("", await driver.Execute(BankBehaviors.Holder, new Nothing(), Context with { Actor = Visitor }));
        Assert.Equal("", await driver.Execute(BankBehaviors.Holder, new Nothing(), Context));
    }

    [Fact]
    public async Task CredentialsMayTakeACallToGet()
    {
        var driver = HolderAt("/accounts/holder").As(Clerk, async (request, cancellationToken) =>
        {
            await Task.Delay(1, cancellationToken);
            request.Headers.Add("X-Actor", "token of the clerk");
        });

        Assert.Equal("token of the clerk", await driver.Execute(BankBehaviors.Holder, new Nothing(), Context with { Actor = Clerk }));
    }

    [Fact]
    public async Task ARefusalWhoseCodeIsMappedIsItsExceptionAgain()
    {
        var driver = Driver().Refusal("refused", () => new Refused("Refused by the API."));

        var refused = await Assert.ThrowsAsync<Refused>(() => driver.Execute(BankBehaviors.Open, "", Context));

        Assert.Equal("Refused by the API.", refused.Message);
    }

    [Fact]
    public async Task ARefusalWhoseCodeIsNotMappedFailsWithItsCode()
    {
        var failed = await Assert.ThrowsAsync<ApiRequestFailed>(() => Driver().Execute(BankBehaviors.Open, "", Context));

        Assert.Equal(
            "\"Open\" failed at the API level with 422 UnprocessableEntity and the code refused, which the driver maps to no refusal: Operation refused.",
            failed.Message);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, failed.StatusCode);
        Assert.Equal("refused", failed.Code);
        Assert.Equal("Open", failed.Behavior);
        Assert.Equal(DriverLevel.Api, failed.Level);
    }

    [Fact]
    public async Task AFailureWithoutADetailHasTheTitleOfItsProblem()
    {
        var failed = await Assert.ThrowsAsync<ApiRequestFailed>(() => HolderAt("/accounts/untold").Execute(BankBehaviors.Holder, new Nothing(), Context));

        Assert.Equal(
            "\"Holder\" failed at the API level with 422 UnprocessableEntity and the code untold, which the driver maps to no refusal: Operation refused.",
            failed.Message);
    }

    [Fact]
    public async Task AnErrorOfAnApplicationInDevelopmentFailsWithItsExceptionAndWhereItWasThrown()
    {
        var builder = WebApplication.CreateSlimBuilder(new WebApplicationOptions { EnvironmentName = "Development" });
        builder.WebHost.UseTestServer();
        builder.Logging.ClearProviders();
        builder.AddErrorHandling("urn:bank:problems:");
        await using var app = builder.Build();
        app.UseErrorHandling();
        app.MapGet("/broken", BrokenVault);
        await app.StartAsync(TestContext.Current.CancellationToken);
        var driver = new ApiDriver(app.GetTestClient()).Map(BankBehaviors.Holder, _ => Get("/broken"));

        var failed = await Assert.ThrowsAsync<ApiRequestFailed>(() => driver.Execute(BankBehaviors.Holder, new Nothing(), Context));

        Assert.Equal(
            "\"Holder\" failed at the API level with 500 InternalServerError: System.InvalidOperationException: The vault is broken.",
            failed.Message);
        Assert.Equal("System.InvalidOperationException: The vault is broken.", failed.ApplicationError);
        Assert.Contains(nameof(BrokenVault), failed.StackTrace);
        Assert.Contains(nameof(ApiDriver), failed.StackTrace);
    }

    private static IResult BrokenVault() => throw new InvalidOperationException("The vault is broken.");

    [Fact]
    public async Task ARefusedInputFailsWithEachMessageByMember()
    {
        var failed = await Assert.ThrowsAsync<ApiRequestFailed>(() => HolderAt("/accounts/invalid").Execute(BankBehaviors.Holder, new Nothing(), Context));

        Assert.Equal(
            "\"Holder\" failed at the API level with 400 BadRequest: One or more validation errors occurred. holder: required; lines[0].amount: too-much, not-whole.",
            failed.Message);
        Assert.Equal(["holder", "lines[0].amount"], failed.Errors!.Keys);
    }

    [Fact]
    public async Task AnInvalidValueWhoseCodeIsMappedIsItsExceptionAgain()
    {
        var driver = HolderAt("/accounts/negative")
            .Refusal("negative-balance", () => new Refused("Refused by the API."))
            .InvalidInput(_ => new ArgumentException());

        await Assert.ThrowsAsync<Refused>(() => driver.Execute(BankBehaviors.Holder, new Nothing(), Context));
    }

    [Fact]
    public async Task ARefusedInputIsTheExceptionOfInvalidInputAgainWithItsErrors()
    {
        var driver = HolderAt("/accounts/invalid").InvalidInput(errors => new ArgumentException(string.Join(",", errors.Keys)));

        var refused = await Assert.ThrowsAsync<ArgumentException>(() => driver.Execute(BankBehaviors.Holder, new Nothing(), Context));

        Assert.Equal("holder,lines[0].amount", refused.Message);
    }

    [Theory]
    [InlineData("/accounts/text-error")]
    [InlineData("/accounts/malformed")]
    [InlineData("/accounts/array")]
    public async Task AnErrorWithoutProblemDetailsThatCanBeReadFailsWithItsStatus(string path)
    {
        var failed = await Assert.ThrowsAsync<ApiRequestFailed>(() => HolderAt(path).Execute(BankBehaviors.Holder, new Nothing(), Context));

        Assert.Equal("\"Holder\" failed at the API level with 400 BadRequest.", failed.Message);
        Assert.Null(failed.Code);
    }

    [Fact]
    public async Task ARouteThatDoesNotExistFailsWithItsStatusAlsoWhenMissingResourcesAreMapped()
    {
        var driver = HolderAt("/accounts/nowhere").NotFound(() => new KeyNotFoundException("Not found by the API."));

        var failed = await Assert.ThrowsAsync<ApiRequestFailed>(() => driver.Execute(BankBehaviors.Holder, new Nothing(), Context));

        Assert.Equal(HttpStatusCode.NotFound, failed.StatusCode);
    }

    [Fact]
    public async Task AMissingResourceIsTheExceptionOfNotFoundAgain()
    {
        var driver = HolderAt("/accounts/missing").NotFound(() => new KeyNotFoundException("Not found by the API."));

        var missing = await Assert.ThrowsAsync<KeyNotFoundException>(() => driver.Execute(BankBehaviors.Holder, new Nothing(), Context));

        Assert.Equal("Not found by the API.", missing.Message);
    }

    [Fact]
    public async Task ABehaviorTheDriverMapsNoRequestToCannotRunAtTheApiLevel()
    {
        var error = await Assert.ThrowsAsync<BehaviorNotAtLevel>(() => Driver().Execute(AccountBehaviors.Deposit, 5, Context));

        Assert.Equal("\"Deposit\" cannot run at the API level: the driver maps no request to it.", error.Message);
    }

    [Fact]
    public void EachDeclarationIsMadeOnce()
    {
        Assert.Equal("\"Open\" is mapped to a request twice.",
            Assert.Throws<InvalidOperationException>(() => Driver().Map(BankBehaviors.OpenAgain, holder => Post("/accounts", holder))).Message);
        Assert.Equal("The actor \"Clerk\" has credentials twice.",
            Assert.Throws<InvalidOperationException>(() => Driver().As(Clerk, _ => { })).Message);
        Assert.Equal("The refusal \"refused\" is mapped twice.",
            Assert.Throws<InvalidOperationException>(() => Driver().Refusal("refused", () => new Exception()).Refusal("refused", () => new Exception())).Message);
        Assert.Equal("The invalid input is mapped twice.",
            Assert.Throws<InvalidOperationException>(() => Driver().InvalidInput(_ => new Exception()).InvalidInput(_ => new Exception())).Message);
        Assert.Equal("The missing resource is mapped twice.",
            Assert.Throws<InvalidOperationException>(() => Driver().NotFound(() => new Exception()).NotFound(() => new Exception())).Message);
    }

    [Fact]
    public async Task TheDriverIsDeclaredBeforeItsFirstStep()
    {
        var driver = Driver();
        await driver.Execute(BankBehaviors.Open, "Ann", Context);

        Assert.Equal("The driver is declared before its first step.",
            Assert.Throws<InvalidOperationException>(() => driver.Refusal("refused", () => new Exception())).Message);
    }

    [Fact]
    public void AScenarioFailsOnABehaviorItsLevelLacksEvenBeforeAThenThrows()
    {
        var failed = Assert.Throws<ScenarioFailed>(() =>
        {
            Task _ = Bdd.Scenario()
                .ManualProcess(Banking).Via(Driver(), TestContext.Current.CancellationToken)
                .When("the clerk deposits five", Clerk, AccountBehaviors.Deposit, 5)
                .ThenThrows<Exception>("the deposit is refused");
        });

        Assert.IsType<BehaviorNotAtLevel>(failed.InnerException);
        Assert.EndsWith(">>  When the clerk deposits five", failed.Message);
    }

    [Fact]
    public void AScenarioFailsOnARequestThatFailedEvenBeforeAThenThrows()
    {
        var failed = Assert.Throws<ScenarioFailed>(() =>
        {
            Task _ = Bdd.Scenario()
                .ManualProcess(Banking).Via(Driver(), TestContext.Current.CancellationToken)
                .When("the clerk opens an account without a holder", Clerk, BankBehaviors.Open, "")
                .ThenThrows<Exception>("opening is refused");
        });

        Assert.IsType<ApiRequestFailed>(failed.InnerException);
    }

    private static HttpRequestMessage Get(string path) => new(HttpMethod.Get, path);

    private static HttpRequestMessage Post<TBody>(string path, TBody body) =>
        new(HttpMethod.Post, path) { Content = JsonContent.Create(body) };
}
