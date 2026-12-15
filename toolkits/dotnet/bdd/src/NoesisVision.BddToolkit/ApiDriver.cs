using NoesisVision.Annotations.Logical;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace NoesisVision.BddToolkit;

/// <summary>
/// The API level: a behavior becomes an HTTP request to the running application, and its output
/// the JSON of the response, read with the options given, else those of the web. What the driver
/// knows is declared once, with the endpoints, before the first step: <see cref="Map{TInput, TOutput}(Behavior{TInput, TOutput}, Func{TInput, HttpRequestMessage})"/>
/// the request of a behavior, <see cref="As(Actor, Action{HttpRequestMessage})"/> the credentials
/// of an actor, <see cref="Refusal"/> the exception a refusal of the domain becomes again.
/// <para>
/// The client holds no state of its own: no cookies, no redirects followed. Otherwise the
/// credentials of one actor would reach the steps of another.
/// </para>
/// <para>
/// A behavior without output reads no body; one with output fails on a response without a body,
/// and a JSON <c>null</c> is a null output. A scenario relies only on what every level it runs at
/// returns, since an endpoint may return less than its use case.
/// </para>
/// </summary>
[OutAdapter]
public sealed class ApiDriver(HttpClient http, JsonSerializerOptions? json = null) : Driver
{
    private const string ProblemDetails = "application/problem+json";

    private readonly Dictionary<object, Delegate> _requests = [];
    private readonly Dictionary<Actor, Func<HttpRequestMessage, CancellationToken, Task>> _credentials = [];
    private readonly Dictionary<string, Func<string?, Exception>> _refusals = [];
    private volatile bool _started;

    /// <summary>The request a behavior becomes. Any declaration of the behavior's method finds it.</summary>
    public ApiDriver Map<TInput, TOutput>(Behavior<TInput, TOutput> behavior, Func<TInput, HttpRequestMessage> request) =>
        Map(behavior, (TInput input, StepContext _) => request(input));

    /// <summary>The request a behavior becomes, made with the step it runs in.</summary>
    public ApiDriver Map<TInput, TOutput>(Behavior<TInput, TOutput> behavior, Func<TInput, StepContext, HttpRequestMessage> request)
    {
        Declaring();
        if (!_requests.TryAdd(behavior, request))
            throw new InvalidOperationException($"\"{behavior.Name}\" is mapped to a request twice.");
        return this;
    }

    /// <summary>The credentials of an actor, added to every request a step of that actor sends. Other requests have none.</summary>
    public ApiDriver As(Actor actor, Action<HttpRequestMessage> credentials) =>
        As(actor, (request, _) =>
        {
            credentials(request);
            return Task.CompletedTask;
        });

    /// <summary>The credentials of an actor that take a call to get, such as a token.</summary>
    public ApiDriver As(Actor actor, Func<HttpRequestMessage, CancellationToken, Task> credentials)
    {
        Declaring();
        if (!_credentials.TryAdd(actor, credentials))
            throw new InvalidOperationException($"The actor \"{actor.Name}\" has credentials twice.");
        return this;
    }

    /// <summary>
    /// The exception a refusal of this code becomes, made of the refusal's detail. The code is the
    /// one of the problem details: with <c>UseCaseEndpoints.Refusing</c> of the tech toolkit, the
    /// name of the refusal's own type, so a subclass has a code of its own. The detail is null
    /// for a refusal without a message of its own.
    /// </summary>
    public ApiDriver Refusal(string code, Func<string?, Exception> refusal)
    {
        Declaring();
        if (!_refusals.TryAdd(code, refusal))
            throw new InvalidOperationException($"The refusal \"{code}\" is mapped twice.");
        return this;
    }

    public async Task<TOutput> Execute<TInput, TOutput>(Behavior<TInput, TOutput> behavior, TInput input, StepContext context)
    {
        _started = true;
        if (!_requests.TryGetValue(behavior, out var requestOf))
            throw new BehaviorNotAtLevel(behavior.Name, DriverLevel.Api, "the driver maps no request to it");
        using var request = ((Func<TInput, StepContext, HttpRequestMessage>)requestOf)(input, context);
        if (context.Actor is { } actor && _credentials.TryGetValue(actor, out var credentials))
            await credentials(request, context.CancellationToken);
        using var response = await http.SendAsync(request, context.CancellationToken);
        if (!response.IsSuccessStatusCode) throw await FailureOf(behavior.Name, response, context.CancellationToken);
        if (typeof(TOutput) == typeof(Nothing)) return default!;
        if (response.StatusCode == HttpStatusCode.NoContent || response.Content.Headers.ContentLength == 0)
            throw new ApiRequestFailed(behavior.Name, response.StatusCode, null, "the response has no body for the behavior's output");
        return (await response.Content.ReadFromJsonAsync<TOutput>(json, context.CancellationToken))!;
    }

    private void Declaring()
    {
        if (_started) throw new InvalidOperationException("The driver is declared before its first step.");
    }

    private async Task<Exception> FailureOf(string behavior, HttpResponseMessage response, CancellationToken cancellationToken)
    {
        var (code, title, detail) = await ProblemOf(response, cancellationToken);
        return code is not null && _refusals.TryGetValue(code, out var refusal)
            ? refusal(detail)
            : new ApiRequestFailed(behavior, response.StatusCode, code, detail ?? title);
    }

    private static async Task<(string? Code, string? Title, string? Detail)> ProblemOf(HttpResponseMessage response, CancellationToken cancellationToken)
    {
        if (!string.Equals(response.Content.Headers.ContentType?.MediaType, ProblemDetails, StringComparison.OrdinalIgnoreCase)) return default;
        try
        {
            using var problem = await JsonDocument.ParseAsync(await response.Content.ReadAsStreamAsync(cancellationToken), cancellationToken: cancellationToken);
            return (StringOf(problem.RootElement, "code"), StringOf(problem.RootElement, "title"), StringOf(problem.RootElement, "detail"));
        }
        catch (JsonException)
        {
            return default;
        }
    }

    private static string? StringOf(JsonElement problem, string name) =>
        problem.ValueKind == JsonValueKind.Object && problem.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;
}
