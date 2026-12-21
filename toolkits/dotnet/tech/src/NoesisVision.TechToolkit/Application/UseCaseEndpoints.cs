using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Application;

[InAdapter]
public static class UseCaseEndpoints
{
    /// <summary>Maps a POST endpoint to the use case that takes its body.</summary>
    public static RouteHandlerBuilder MapPost<TInput, TOutput>(this IEndpointRouteBuilder endpoints, string pattern) =>
        endpoints.MapPost(pattern, ([FromBody] TInput input, [FromServices] UseCase<TInput, TOutput> useCase) => useCase(input))
            .Produces<TOutput>()
            .ProducesProblem(StatusCodes.Status422UnprocessableEntity);

    /// <summary>
    /// Endpoint filter that answers <typeparamref name="TRefusal"/> with 422. The client sees the exception's type name
    /// and message.
    /// </summary>
    public static async ValueTask<object?> Refusing<TRefusal>(
        EndpointFilterInvocationContext context, EndpointFilterDelegate next)
        where TRefusal : Exception
    {
        try
        {
            return await next(context);
        }
        catch (TRefusal refusal)
        {
            return Results.Problem(
                statusCode: StatusCodes.Status422UnprocessableEntity,
                title: "The request is refused.",
                detail: refusal.Message == $"Exception of type '{refusal.GetType().FullName}' was thrown." ? null : refusal.Message,
                extensions: new Dictionary<string, object?> { ["code"] = refusal.GetType().Name });
        }
    }
}
