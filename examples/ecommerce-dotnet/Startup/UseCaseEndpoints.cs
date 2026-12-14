using NoesisVision.TechToolkit;

namespace MyCompany.ECommerce.Monolith.Startup;

internal static class UseCaseEndpoints
{
    /// <summary>
    /// Maps a POST endpoint to the use case that takes its body: the endpoint asks the DI container for
    /// <see cref="UseCase{TInput,TOutput}"/> only, so a request creates only the dependencies of that use case.
    /// </summary>
    public static RouteHandlerBuilder MapPost<TInput, TOutput>(this IEndpointRouteBuilder endpoints, string pattern) =>
        endpoints.MapPost(pattern, (TInput input, UseCase<TInput, TOutput> useCase) => useCase(input));
}
