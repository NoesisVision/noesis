using System.Net;
using MyCompany.ECommerce.TechnicalStuff.Domain;
using NoesisVision.BddToolkit;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>
/// The API level: a behavior becomes an HTTP request, its output is the JSON of the response,
/// and a refusal (422) becomes the domain error again.
/// </summary>
public sealed class ApiDriver(HttpClient http) : Driver
{
    private readonly Dictionary<object, Delegate> _requests = [];

    public ApiDriver Map<TInput, TOutput>(
        Behavior<TInput, TOutput> behavior, Func<TInput, HttpRequestMessage> request)
    {
        _requests.Add(behavior, request);
        return this;
    }

    public async Task<TOutput> Execute<TInput, TOutput>(
        Behavior<TInput, TOutput> behavior, TInput input, StepContext context)
    {
        if (!_requests.TryGetValue(behavior, out var request))
            throw new InvalidOperationException($"\"{behavior.Name}\" has no API endpoint in this driver.");
        using var response = await http.SendAsync(((Func<TInput, HttpRequestMessage>)request)(input),
            context.CancellationToken);
        if (response.StatusCode == HttpStatusCode.UnprocessableEntity) throw new DomainError();
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<TOutput>(context.CancellationToken))!;
    }
}
