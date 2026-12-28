using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using NoesisVision.TechToolkit.Application;
using NoesisVision.TechToolkit.Errors;

namespace NoesisVision.BddToolkit.Tests;

public sealed class ApiDriverOfAnApplicationTests : IAsyncLifetime
{
    private WebApplication _app = null!;

    private StepContext Context { get; } = new() { Text = "a step", CancellationToken = TestContext.Current.CancellationToken };

    public async ValueTask InitializeAsync()
    {
        var builder = WebApplication.CreateSlimBuilder();
        builder.WebHost.UseTestServer();
        builder.Logging.ClearProviders();
        builder.AddErrorHandling("urn:library:problems:");
        builder.Services.ConfigureHttpJsonOptions(json => json.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));
        builder.Services.AddBehaviorsOf(typeof(Library));
        _app = builder.Build();
        _app.UseErrorHandling();
        var library = _app.MapGroup("/library");
        library.MapPost<LendBook, Loan>("/loans");
        library.MapGet("/v{version}/{shelf}/books",
                (string shelf, Coin? coin, int[] years, string? title, UseCase<FindBooks, Found> find) =>
                    find(new FindBooks(shelf, coin, years, title)))
            .WithMetadata(new FixedRouteValue("version", "2"));
        library.MapGet("/readers", ([AsParameters] FindReader query, UseCase<FindReader, Found> find) => find(query));
        library.MapGet("/renamed/{id}", (int id, UseCase<GetLoan, Loan> get) => get(new GetLoan(id)));
        library.MapGet("/v{version}/rules", (UseCase<GetRules, string> get) => get(new GetRules()));
        library.MapGet("/old-hours", (UseCase<GetHours, string> get) => get(new GetHours()));
        library.MapGet("/hours", (UseCase<GetHours, string> get) => get(new GetHours()));
        await _app.StartAsync(TestContext.Current.CancellationToken);
    }

    public async ValueTask DisposeAsync() => await _app.DisposeAsync();

    private ApiDriver Driver() => new(_app.GetTestClient(), _app.Services);

    [Fact]
    public async Task AnInputThatTheEndpointTakesWholeIsItsBody() =>
        Assert.Equal(new Loan("Emma", Coin.Gold), await Driver().Execute(LibraryBehaviors.LendBook, new LendBook("Emma", Coin.Gold), Context));

    [Fact]
    public async Task MembersThatTheEndpointTakesGoToItsRouteAndQuery()
    {
        var found = await Driver().Execute(LibraryBehaviors.FindBooks, new FindBooks("a & b?", Coin.Gold, [1815, 1816], "Emma?"), Context);

        Assert.Equal("a & b?|Gold|1815,1816|Emma?", found.Text);
    }

    [Fact]
    public async Task AMemberWithoutAValueIsLeftOut()
    {
        var found = await Driver().Execute(LibraryBehaviors.FindBooks, new FindBooks("a", null, [], null), Context);

        Assert.Equal("a|||none", found.Text);
    }

    [Fact]
    public async Task AnInputTakenAsParametersGoesToTheQuery() =>
        Assert.Equal(new Found("Ann"), await Driver().Execute(LibraryBehaviors.FindReader, new FindReader("Ann"), Context));

    [Fact]
    public async Task AMappedRequestComesBeforeTheEndpoint()
    {
        var driver = Driver().Map(LibraryBehaviors.GetLoan, query => new HttpRequestMessage(HttpMethod.Get, $"/library/renamed/{query.LoanId}"));

        Assert.Equal(new Loan("7", Coin.Gold), await driver.Execute(LibraryBehaviors.GetLoan, new GetLoan(7), Context));
    }

    [Fact]
    public async Task AMemberThatTheEndpointDoesNotTakeNeedsAMappedRequest() => Assert.Equal(
        "\"GetLoan\" cannot run at the API level: GET /library/renamed/{id} has no parameter for LoanId, so map a request to the behavior.",
        (await RefusalOf(LibraryBehaviors.GetLoan, new GetLoan(7))).Message);

    [Fact]
    public async Task ARouteThatNeedsAnotherValueNeedsAMappedRequest() => Assert.Equal(
        "\"GetRules\" cannot run at the API level: the route of GET /library/v{version}/rules needs a value that the input does not have, so map a request to the behavior.",
        (await RefusalOf(LibraryBehaviors.GetRules, new GetRules())).Message);

    [Fact]
    public async Task TwoEndpointsOfOneUseCaseNeedAMappedRequest() => Assert.Equal(
        "\"GetHours\" cannot run at the API level: GET /library/old-hours and GET /library/hours ask for its use case, so map a request to the behavior.",
        (await RefusalOf(LibraryBehaviors.GetHours, new GetHours())).Message);

    [Fact]
    public async Task ABehaviorWithoutAnEndpointCannotRunAtTheApiLevel() => Assert.Equal(
        "\"Burn\" cannot run at the API level: the driver maps no request to it, and no endpoint asks for its use case.",
        (await RefusalOf(LibraryBehaviors.Burn, new BurnBook())).Message);

    [Fact]
    public async Task ErrorsOfAnAssemblyAreThemselvesAgainByTheirCodes()
    {
        var driver = Driver().Refusals(typeof(BookLent).Assembly);

        await Assert.ThrowsAsync<BookLent>(() => driver.Execute(LibraryBehaviors.LendBook, new LendBook("lent", Coin.Gold), Context));
        await Assert.ThrowsAsync<BookLost>(() => driver.Execute(LibraryBehaviors.LendBook, new LendBook("lost", Coin.Gold), Context));
    }

    [Fact]
    public async Task AnErrorThatNeedsMoreThanAMessageIsMappedByItsCode()
    {
        var driver = Driver().Refusals(typeof(BookLent).Assembly);
        var lendDamaged = new LendBook("damaged", Coin.Gold);

        Assert.Equal("book-damaged", (await Assert.ThrowsAsync<ApiRequestFailed>(() => driver.Execute(LibraryBehaviors.LendBook, lendDamaged, Context))).Code);
        await Assert.ThrowsAsync<BookDamaged>(() => Driver()
            .Refusals(typeof(BookLent).Assembly)
            .Refusal("book-damaged", () => new BookDamaged(pages: 0, by: ""))
            .Execute(LibraryBehaviors.LendBook, lendDamaged, Context));
    }

    private Task<BehaviorNotAtLevel> RefusalOf<TInput, TOutput>(Behavior<TInput, TOutput> behavior, TInput input) =>
        Assert.ThrowsAsync<BehaviorNotAtLevel>(() => Driver().Execute(behavior, input, Context));
}
