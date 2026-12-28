using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Application;

/// <summary>
/// Runs a command handler or a use case and gives its outcome as a typed HTTP result, so that an endpoint is one
/// expression. Failures are exceptions, which <c>AddErrorHandling</c> answers.
/// </summary>
[InAdapter]
public static class EndpointResults
{
    extension<TCommand>(CommandHandler<TCommand> handler)
        where TCommand : Command
    {
        /// <summary>Handles the command and answers 204.</summary>
        public async Task<NoContent> NoContent(TCommand command)
        {
            await handler.Handle(command);
            return TypedResults.NoContent();
        }
    }

    extension<TCommand, TResult>(CommandHandler<TCommand, TResult> handler)
        where TCommand : Command
    {
        /// <summary>
        /// Handles the command and answers 201 with the result as the body and a Location header that points to the
        /// named route. The version segment of a versioned route comes from the current request.
        /// </summary>
        public async Task<CreatedAtRoute<TResult>> CreatedAtRoute(
            TCommand command, string routeName, Func<TResult, object> routeValues) =>
            Created(await handler.Handle(command), routeName, routeValues);
    }

    extension<TInput, TOutput>(UseCase<TInput, TOutput> useCase)
    {
        /// <summary>
        /// Runs the use case and answers 201 with the output as the body and a Location header that points to the
        /// named route. The version segment of a versioned route comes from the current request.
        /// </summary>
        public async Task<CreatedAtRoute<TOutput>> CreatedAtRoute(
            TInput input, string routeName, Func<TOutput, object> routeValues) =>
            Created(await useCase(input), routeName, routeValues);
    }

    private static CreatedAtRoute<T> Created<T>(T created, string routeName, Func<T, object> routeValues) =>
        TypedResults.CreatedAtRoute(created, routeName, routeValues(created));
}
