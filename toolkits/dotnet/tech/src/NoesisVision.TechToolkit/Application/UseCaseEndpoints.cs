using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Application;

[InAdapter]
public static class UseCaseEndpoints
{
    /// <summary>Maps a POST endpoint to the use case that takes its body. A request without a body is a 400.</summary>
    public static RouteHandlerBuilder MapPost<TInput, TOutput>(this IEndpointRouteBuilder endpoints, string pattern)
        where TInput : notnull =>
        endpoints.MapPost(pattern, ([FromBody] TInput input, [FromServices] UseCase<TInput, TOutput> useCase) => useCase(input))
            .Produces<TOutput>()
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status422UnprocessableEntity);
}
