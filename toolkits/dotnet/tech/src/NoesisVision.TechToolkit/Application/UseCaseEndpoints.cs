using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Application;

[InAdapter]
public static class UseCaseEndpoints
{
    /// <summary>
    /// Maps a POST endpoint to the use case that takes its body. The endpoint asks the DI container
    /// for <see cref="UseCase{TInput,TOutput}"/> only, so a request creates only the dependencies of
    /// that use case.
    /// </summary>
    public static RouteHandlerBuilder MapPost<TInput, TOutput>(this IEndpointRouteBuilder endpoints, string pattern) =>
        endpoints.MapPost(pattern, ([FromBody] TInput input, [FromServices] UseCase<TInput, TOutput> useCase) => useCase(input))
            .Produces<TOutput>()
            .ProducesProblem(StatusCodes.Status422UnprocessableEntity);

    /// <summary>
    /// An endpoint filter that answers a refusal of the domain, an exception of
    /// <typeparamref name="TRefusal"/>, with 422 Unprocessable Entity and problem details. Their
    /// <c>code</c> is the name of the refusal's type, so a client can tell refusals apart, and
    /// their <c>detail</c> the refusal's message, which reaches the client: a refusal's message
    /// must be fit to show. A refusal without a message of its own has no <c>detail</c>:
    /// <c>group.AddEndpointFilter(UseCaseEndpoints.Refusing&lt;DomainError&gt;)</c>.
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
