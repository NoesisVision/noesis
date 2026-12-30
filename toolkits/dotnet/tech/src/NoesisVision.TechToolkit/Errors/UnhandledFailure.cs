using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Errors;

/// <summary>Answers an exception that no <see cref="IExceptionHandler"/> takes, by what <see cref="RetryAdvice"/> says about it.</summary>
[InAdapter]
internal static class UnhandledFailure
{
    private const string RetryAfterSeconds = "5";

    public static async Task Answer(HttpContext http)
    {
        var exception = http.Features.GetRequiredFeature<IExceptionHandlerFeature>().Error;
        var retry = http.RequestServices.GetRequiredService<RetryAdvice>().For(exception);
        if (retry == Retry.Later)
            http.Response.Headers.RetryAfter = RetryAfterSeconds;

        await http.RequestServices.GetRequiredService<IProblemDetailsService>().WriteProblem(http, exception, retry switch
        {
            Retry.Later => Problems.ServiceUnavailable("The request could not be completed right now. Retry it later."),
            Retry.OnlyIfIdempotent => Problems.OutcomeUnknown(),
            _ => new ProblemDetails { Status = StatusCodes.Status500InternalServerError }
        });
    }
}
