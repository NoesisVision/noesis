using System.Diagnostics;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;
using NoesisVision.TechToolkit.Cancellation;

namespace NoesisVision.TechToolkit.Errors;

[TechnicalService]
public static class DI
{
    private const string LinkOfTheFramework = "https://tools.ietf.org/html/rfc";

    extension(IServiceCollection services)
    {
        /// <summary>Registers <see cref="RetryAdvice"/>. <c>AddErrorHandling</c> does it too. Can be called more than once.</summary>
        public IServiceCollection AddRetryAdvice()
        {
            services.TryAddSingleton<RetryAdvice>();

            return services;
        }

        /// <summary>
        /// Adds what <see cref="RetryAdvice"/> says about exceptions of your own, or something else than the toolkit says
        /// about one that it knows. The rule that was added last and knows the exception decides.
        /// </summary>
        public IServiceCollection AddRetryRule(RetryRule rule) => services.AddRetryAdvice().AddSingleton(rule);
    }

    extension(WebApplicationBuilder builder)
    {
        /// <summary>
        /// Answers every failed request with problem details (RFC 9457): <see cref="OperationRefusedError"/>,
        /// <see cref="NotFoundException"/>, a refused input, an <see cref="InvalidValueError"/> and a body that cannot be
        /// read (all three 400 with <c>errors</c> by member as named in JSON), <see cref="CorruptedDataError"/> and
        /// <see cref="ImpossibleStateError"/>, and work cancelled by the shutdown. Any other exception is a 503 when
        /// <see cref="RetryAdvice"/> says that repeating can help, and otherwise a 500. The message of an
        /// exception goes to the log and, except in Development, never to the client. Use it with <c>UseErrorHandling</c>. Add an
        /// <see cref="Microsoft.AspNetCore.Diagnostics.IExceptionHandler"/> for an exception of your own; the order does
        /// not matter while no two handlers take the same exception. A <c>CustomizeProblemDetails</c> of your own runs first.
        /// </summary>
        /// <param name="problemTypePrefix">
        /// Precedes every relative <c>type</c>, the kinds of <see cref="ProblemTypes"/> and the application's own:
        /// <c>urn:shop:problems:</c> gives <c>urn:shop:problems:not-found</c>.
        /// </param>
        public WebApplicationBuilder AddErrorHandling(string problemTypePrefix)
        {
            var services = builder.Services;
            var exposesExceptions = builder.Environment.IsDevelopment();

            services.AddProblemDetails();
            services.PostConfigure<ProblemDetailsOptions>(options =>
            {
                var ofTheApplication = options.CustomizeProblemDetails;
                options.CustomizeProblemDetails = context =>
                {
                    ofTheApplication?.Invoke(context);
                    NameTheRequest(context);
                    NameTheKindAndMembersOfARefusedInput(context);
                    PrefixTheKind(context.ProblemDetails, problemTypePrefix);
                    if (exposesExceptions)
                        AddTheException(context);
                };
            });
            services.Configure<RouteHandlerOptions>(ThrowOnBadRequestInEveryEnvironment);
            services.Configure<ExceptionHandlerOptions>(LogEveryServerFaultOnceAndNothingElse);
            services.Configure<ExceptionHandlerOptions>(options => options.ExceptionHandler = UnhandledFailure.Answer);

            services.AddRetryAdvice();
            services.AddScopeCancellation();
            services.AddExceptionHandler<FailureHandler>();

            return builder;
        }
    }

    extension(WebApplication app)
    {
        /// <summary>Call it first: it answers only the failures of the middleware that comes after it.</summary>
        public WebApplication UseErrorHandling()
        {
            app.UseExceptionHandler();
            app.UseStatusCodePages();

            return app;
        }
    }

    private static void NameTheRequest(ProblemDetailsContext context)
    {
        var (request, problem) = (context.HttpContext.Request, context.ProblemDetails);

        problem.Instance ??= request.PathBase.Add(request.Path);
        problem.Extensions[ProblemExtensions.RequestId] = context.HttpContext.TraceIdentifier;
        if ((context.HttpContext.Features.Get<IHttpActivityFeature>()?.Activity ?? Activity.Current) is { } activity)
            problem.Extensions[ProblemExtensions.TraceId] = activity.TraceId.ToString();
        else
            problem.Extensions.Remove(ProblemExtensions.TraceId);
    }

    private static void NameTheKindAndMembersOfARefusedInput(ProblemDetailsContext context)
    {
        if (context.ProblemDetails is not HttpValidationProblemDetails validation)
            return;

        if (validation.Type is null || validation.Type.StartsWith(LinkOfTheFramework, StringComparison.Ordinal))
            validation.Type = ProblemTypes.Validation;

        // An input that cannot be read already has the names that the client sent. All others come from C# members.
        if (context.Exception is not BadHttpRequestException)
            validation.Errors = validation.Errors
                .GroupBy(error => MemberNames.InJson(error.Key, context.HttpContext), error => error.Value)
                .ToDictionary(member => member.Key, codes => codes.SelectMany(each => each).Distinct().ToArray());
    }

    private static void PrefixTheKind(ProblemDetails problem, string prefix)
    {
        if (problem.Type is { } kind && !Uri.IsWellFormedUriString(kind, UriKind.Absolute))
            problem.Type = prefix + kind;
    }

    private static void AddTheException(ProblemDetailsContext context)
    {
        if (context.Exception is not { } exception)
            return;

        context.ProblemDetails.Extensions[ProblemExtensions.Exception] = new
        {
            Type = exception.GetType().FullName,
            exception.Message,
            StackTrace = exception.StackTrace?.Split(Environment.NewLine, StringSplitOptions.TrimEntries)
        };
    }

    private static void ThrowOnBadRequestInEveryEnvironment(RouteHandlerOptions options) =>
        options.ThrowOnBadRequest = true;

    private static void LogEveryServerFaultOnceAndNothingElse(ExceptionHandlerOptions options) =>
        options.SuppressDiagnosticsCallback = context =>
            context.HttpContext.Response.StatusCode < StatusCodes.Status500InternalServerError
            || FailureHandler.Logs(context.Exception);
}
