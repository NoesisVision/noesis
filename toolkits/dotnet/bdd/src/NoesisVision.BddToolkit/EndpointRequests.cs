using NoesisVision.Annotations.Logical;
using System.Net.Http.Json;
using System.Reflection;
using System.Text.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.AspNetCore.Routing.Template;
using Microsoft.Extensions.DependencyInjection;
using NoesisVision.TechToolkit.Application;

namespace NoesisVision.BddToolkit;

/// <summary>
/// Makes the request of a behavior from the endpoint whose handler asks for its use case. A handler that takes the
/// input of the use case whole gets it as the body; any other gets each member of the input as the parameter
/// of its name, in the route or in the query.
/// </summary>
[TechnicalService]
internal sealed class EndpointRequests(IServiceProvider services, JsonSerializerOptions json)
{
    private readonly ILookup<Type, RouteEndpoint> _endpoints = services.GetRequiredService<EndpointDataSource>().Endpoints
        .OfType<RouteEndpoint>()
        .SelectMany(endpoint => ParametersOf(endpoint).Select(parameter => (parameter.ParameterType, Endpoint: endpoint)))
        .ToLookup(asked => asked.ParameterType, asked => asked.Endpoint);

    private readonly TemplateBinderFactory _binders = services.GetRequiredService<TemplateBinderFactory>();

    public HttpRequestMessage RequestFor<TInput, TOutput>(Behavior<TInput, TOutput> behavior, TInput input)
    {
        var endpoint = EndpointOf(behavior);
        var inputParameter = ParametersOf(endpoint).FirstOrDefault(parameter => parameter.ParameterType == typeof(TInput));
        var isBody = inputParameter is not null && inputParameter.GetCustomAttribute<AsParametersAttribute>() is null;

        var values = new RouteValueDictionary();
        foreach (var fixedValue in endpoint.Metadata.GetOrderedMetadata<FixedRouteValue>())
            values[fixedValue.Parameter] = fixedValue.Value;
        if (!isBody)
            AddMembers(values, behavior, input, endpoint, takesEveryMember: inputParameter is not null);

        var path = _binders.Create(endpoint.RoutePattern).BindValues(values)
                   ?? throw NotAtLevel(behavior, $"the route of {NameOf(endpoint)} needs a value that the input does not have");
        return new HttpRequestMessage(new HttpMethod(MethodOf(endpoint)), path)
        {
            Content = isBody ? JsonContent.Create(input, options: json) : null
        };
    }

    private RouteEndpoint EndpointOf<TInput, TOutput>(Behavior<TInput, TOutput> behavior) => _endpoints[behavior.Subject].ToArray() switch
    {
        [var only] => only,
        [] => throw new BehaviorNotAtLevel(behavior.Name, DriverLevel.Api,
            "the driver maps no request to it, and no endpoint asks for its use case"),
        var several => throw NotAtLevel(behavior, $"{string.Join(" and ", several.Select(NameOf))} ask for its use case")
    };

    private void AddMembers<TInput, TOutput>(
        RouteValueDictionary values, Behavior<TInput, TOutput> behavior, TInput input, RouteEndpoint endpoint, bool takesEveryMember)
    {
        var parameters = ParametersOf(endpoint).Select(parameter => parameter.Name).ToHashSet(StringComparer.OrdinalIgnoreCase);
        foreach (var member in typeof(TInput).GetProperties(BindingFlags.Public | BindingFlags.Instance))
        {
            if (!takesEveryMember && !parameters.Contains(member.Name))
                throw NotAtLevel(behavior, $"{NameOf(endpoint)} has no parameter for {member.Name}");
            values[member.Name] = TextOf(JsonSerializer.SerializeToElement(member.GetValue(input), member.PropertyType, json));
        }
    }

    private static object? TextOf(JsonElement value) => value.ValueKind switch
    {
        JsonValueKind.Null => null,
        JsonValueKind.String => value.GetString(),
        JsonValueKind.Array => value.EnumerateArray().Select(TextOf).ToArray(),
        _ => value.GetRawText()
    };

    private static BehaviorNotAtLevel NotAtLevel<TInput, TOutput>(Behavior<TInput, TOutput> behavior, string reason) =>
        new(behavior.Name, DriverLevel.Api, $"{reason}, so map a request to the behavior");

    private static ParameterInfo[] ParametersOf(RouteEndpoint endpoint) =>
        endpoint.Metadata.GetMetadata<MethodInfo>()?.GetParameters() ?? [];

    private static string NameOf(RouteEndpoint endpoint) => $"{MethodOf(endpoint)} {endpoint.RoutePattern.RawText}";

    private static string MethodOf(RouteEndpoint endpoint) =>
        endpoint.Metadata.GetMetadata<IHttpMethodMetadata>()?.HttpMethods.FirstOrDefault() ?? HttpMethods.Get;
}
