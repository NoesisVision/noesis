using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Errors;

[InAdapter]
public static class ProblemDetailsWriting
{
    extension(IProblemDetailsService problems)
    {
        /// <summary>
        /// Answers a failed request with <paramref name="problem"/>. Call it in an
        /// <see cref="Microsoft.AspNetCore.Diagnostics.IExceptionHandler"/>, which then returns <c>true</c>. A client
        /// whose <c>Accept</c> header rules out JSON gets the status without a body.
        /// </summary>
        public async ValueTask WriteProblem(HttpContext httpContext, Exception exception, ProblemDetails problem)
        {
            httpContext.Response.StatusCode = problem.Status ?? StatusCodes.Status500InternalServerError;

            await problems.TryWriteAsync(new ProblemDetailsContext
            {
                HttpContext = httpContext,
                Exception = exception,
                ProblemDetails = problem
            });
        }
    }
}
