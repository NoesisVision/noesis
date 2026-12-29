using System.Reflection;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.AspNetCore.Routing.Patterns;
using Microsoft.Extensions.DependencyInjection;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Application;

/// <summary>Finds the endpoints that ask for a use case that the container does not have.</summary>
[TechnicalService]
internal static class EndpointUseCases
{
    public static IReadOnlyList<string> FailuresOf(IEndpointRouteBuilder app, IReadOnlyCollection<Type> registered)
    {
        var services = app.ServiceProvider.GetRequiredService<IServiceProviderIsService>();
        List<string> failures = [];

        foreach (var endpoints in app.DataSources)
        {
            var failuresBefore = failures.Count;
            try
            {
                // A convention sees the handler of an endpoint before ASP.NET binds its parameters.
                endpoints.GetGroupedEndpoints(new RouteGroupContext
                {
                    Prefix = RoutePatternFactory.Parse(""),
                    ApplicationServices = app.ServiceProvider,
                    Conventions = [endpoint => failures.AddRange(FailuresOf(endpoint, services, registered))]
                });
            }
            catch (InvalidOperationException) when (failures.Count > failuresBefore)
            {
                // ASP.NET takes a use case that is no service for the body of the request, and refuses the endpoint.
            }
        }

        return failures;
    }

    private static IEnumerable<string> FailuresOf(
        EndpointBuilder endpoint, IServiceProviderIsService services, IReadOnlyCollection<Type> registered) => endpoint.Metadata
        .OfType<MethodInfo>()
        .SelectMany(handler => handler.GetParameters())
        .SelectMany(TypesOf)
        .Where(type => DI.IsUseCase(type) && !services.IsService(type))
        .Select(useCase => $" - {NameOf(endpoint)} asks for {useCase}. {AdviceFor(useCase, registered)}");

    private static IEnumerable<Type> TypesOf(ParameterInfo parameter) => parameter.IsDefined(typeof(AsParametersAttribute))
        ? parameter.ParameterType.GetProperties().Select(property => property.PropertyType)
        : [parameter.ParameterType];

    private static string AdviceFor(Type useCase, IEnumerable<Type> registered)
    {
        var input = useCase.GenericTypeArguments[0];

        return registered.FirstOrDefault(other => other.GenericTypeArguments[0] == input) is { } other
            ? $"The registered behavior that takes {input} is a {other}."
            : $"Call AddBehaviorsOf with the service whose behavior takes {input}.";
    }

    private static string NameOf(EndpointBuilder endpoint)
    {
        var methods = endpoint.Metadata.OfType<IHttpMethodMetadata>().LastOrDefault()?.HttpMethods ?? [];
        var route = (endpoint as RouteEndpointBuilder)?.RoutePattern.RawText ?? endpoint.DisplayName;

        return $"{string.Join(", ", methods)} {route}".TrimStart();
    }
}
