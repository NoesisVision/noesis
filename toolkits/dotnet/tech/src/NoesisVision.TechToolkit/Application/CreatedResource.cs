using System.Reflection;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Http.Metadata;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Application;

/// <summary>
/// The answer 201 with a value as the body and the path of a named route as its <c>Location</c>. A path has no host and
/// no scheme, so it is right behind a proxy too, and the <c>Host</c> header of the request cannot change it.
/// </summary>
[InAdapter]
public sealed class CreatedResource<TValue> : IResult, IEndpointMetadataProvider, IStatusCodeHttpResult, IValueHttpResult<TValue>
{
    private readonly string _routeName;
    private readonly object _routeValues;

    internal CreatedResource(TValue value, string routeName, object routeValues) =>
        (Value, _routeName, _routeValues) = (value, routeName, routeValues);

    public TValue Value { get; }

    public int? StatusCode => StatusCodes.Status201Created;

    public Task ExecuteAsync(HttpContext httpContext)
    {
        var path = httpContext.RequestServices.GetRequiredService<LinkGenerator>()
            .GetPathByName(httpContext, _routeName, _routeValues);
        return path is null
            ? throw new DesignError($"No route has the name '{_routeName}' and takes the values {_routeValues}.")
            : TypedResults.Created(path, Value).ExecuteAsync(httpContext);
    }

    static void IEndpointMetadataProvider.PopulateMetadata(MethodInfo method, EndpointBuilder builder) =>
        PopulateMetadataOf<Created<TValue>>(method, builder);

    private static void PopulateMetadataOf<TResult>(MethodInfo method, EndpointBuilder builder)
        where TResult : IEndpointMetadataProvider =>
        TResult.PopulateMetadata(method, builder);
}
