using System.Runtime.CompilerServices;
using Asp.Versioning;
using Asp.Versioning.Builder;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;

namespace NoesisVision.TechToolkit.Api.Endpoints;

/// <summary>
/// Maps one version of one endpoint. The version is the last segment of its route: <c>MapPost(2, "/orders", …)</c>
/// serves <c>POST /orders/v2</c>. An endpoint's versions are its own: adding <c>v3</c> to one endpoint changes no other.
/// </summary>
[InAdapter]
public static class VersionedEndpoints
{
    private const string VersionParameter = "version";
    private const string VersionSegment = $"/v{{{VersionParameter}:apiVersion}}";

    private static readonly ConditionalWeakTable<IEndpointRouteBuilder, Dictionary<string, (string Name, ApiVersionSetBuilder Versions, ApiVersionSet Set)>> Sets = new();

    extension(IEndpointRouteBuilder endpoints)
    {
        /// <summary>Maps one version of a GET endpoint.</summary>
        /// <param name="version">The version, the last segment of the route: <c>v1</c>.</param>
        /// <param name="pattern">The route without its version.</param>
        /// <param name="handler">What answers the requests of this version.</param>
        /// <param name="deprecated">The day from which the version is deprecated; it then moves to the deprecated document.</param>
        /// <param name="sunset">The day the version is removed, reported in the <c>Sunset</c> header.</param>
        public RouteHandlerBuilder MapGet(
            int version, string pattern, Delegate handler, DateOnly? deprecated = null, DateOnly? sunset = null) =>
            endpoints.MapVersion(HttpMethods.Get, version, pattern, handler, deprecated, sunset);

        /// <inheritdoc cref="MapGet(IEndpointRouteBuilder, int, string, Delegate, DateOnly?, DateOnly?)"/>
        public RouteHandlerBuilder MapPost(
            int version, string pattern, Delegate handler, DateOnly? deprecated = null, DateOnly? sunset = null) =>
            endpoints.MapVersion(HttpMethods.Post, version, pattern, handler, deprecated, sunset);

        /// <inheritdoc cref="MapGet(IEndpointRouteBuilder, int, string, Delegate, DateOnly?, DateOnly?)"/>
        public RouteHandlerBuilder MapPut(
            int version, string pattern, Delegate handler, DateOnly? deprecated = null, DateOnly? sunset = null) =>
            endpoints.MapVersion(HttpMethods.Put, version, pattern, handler, deprecated, sunset);

        /// <inheritdoc cref="MapGet(IEndpointRouteBuilder, int, string, Delegate, DateOnly?, DateOnly?)"/>
        public RouteHandlerBuilder MapPatch(
            int version, string pattern, Delegate handler, DateOnly? deprecated = null, DateOnly? sunset = null) =>
            endpoints.MapVersion(HttpMethods.Patch, version, pattern, handler, deprecated, sunset);

        /// <inheritdoc cref="MapGet(IEndpointRouteBuilder, int, string, Delegate, DateOnly?, DateOnly?)"/>
        public RouteHandlerBuilder MapDelete(
            int version, string pattern, Delegate handler, DateOnly? deprecated = null, DateOnly? sunset = null) =>
            endpoints.MapVersion(HttpMethods.Delete, version, pattern, handler, deprecated, sunset);

        /// <summary>
        /// Maps one version of a POST endpoint to the use case that takes its body. A request without a body is a 400.
        /// </summary>
        /// <param name="version">The version, the last segment of the route: <c>v1</c>.</param>
        /// <param name="pattern">The route without its version.</param>
        /// <param name="deprecated">The day from which the version is deprecated.</param>
        /// <param name="sunset">The day the version is removed.</param>
        public RouteHandlerBuilder MapPost<TInput, TOutput>(
            int version, string pattern, DateOnly? deprecated = null, DateOnly? sunset = null)
            where TInput : notnull =>
            endpoints.MapPost(version, pattern,
                    ([FromBody] TInput input, [FromServices] UseCase<TInput, TOutput> useCase) => useCase(input),
                    deprecated, sunset)
                .Produces<TOutput>()
                .ProducesValidationProblem()
                .ProducesProblem(StatusCodes.Status422UnprocessableEntity);

        private RouteHandlerBuilder MapVersion(
            string method, int version, string pattern, Delegate handler, DateOnly? deprecated, DateOnly? sunset)
        {
            var route = pattern.TrimEnd('/');
            var (setName, versions, set) = endpoints.VersionSetOf($"{method} {route}");
            var apiVersion = new ApiVersion(version);
            var endpoint = endpoints
                .MapMethods(route + VersionSegment, [method], handler)
                .WithApiVersionSet(set)
                .MapToApiVersion(apiVersion)
                .WithMetadata(new FixedRouteValue(VersionParameter, apiVersion.ToString()))
                .AddEndpointFilterFactory(StrictParameters.RequireMemberNamesForEnums);

            if (deprecated is not { } from)
            {
                versions.HasApiVersion(apiVersion);
                return endpoint;
            }

            versions.HasDeprecatedApiVersion(apiVersion);
            endpoints.AnnounceTheEnd(setName, apiVersion, from, sunset);
            return endpoint.WithMetadata(new Retirement(from, sunset));
        }

        private (string Name, ApiVersionSetBuilder Versions, ApiVersionSet Set) VersionSetOf(string name)
        {
            var sets = Sets.GetOrCreateValue(endpoints);
            lock (sets)
            {
                if (!sets.TryGetValue(name, out var versioned))
                {
                    var setName = $"{name} #{RuntimeHelpers.GetHashCode(endpoints)}";
                    var versions = endpoints.NewApiVersionSet(setName).ReportApiVersions();
                    sets[name] = versioned = (setName, versions, versions.Build());
                }

                return versioned;
            }
        }

        private void AnnounceTheEnd(string apiName, ApiVersion version, DateOnly deprecated, DateOnly? sunset)
        {
            var policies = endpoints.ServiceProvider.GetRequiredService<IOptions<ApiVersioningOptions>>().Value.Policies;

            policies.Deprecate(apiName, version).Effective(AtMidnight(deprecated));
            if (sunset is { } removed)
                policies.Sunset(apiName, version).Effective(AtMidnight(removed));
        }
    }

    private static DateTimeOffset AtMidnight(DateOnly day) => new(day, TimeOnly.MinValue, TimeSpan.Zero);
}
