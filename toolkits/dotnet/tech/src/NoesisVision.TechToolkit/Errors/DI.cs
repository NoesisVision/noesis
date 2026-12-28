using System.Diagnostics;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Features;
using HttpJsonOptions = Microsoft.AspNetCore.Http.Json.JsonOptions;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;
using NoesisVision.TechToolkit.Cancellation;

namespace NoesisVision.TechToolkit.Errors;

[TechnicalService]
public static class DI
{
    extension(WebApplicationBuilder builder)
    {
        /// <summary>
        /// Answers every failed request with problem details (RFC 9457): <see cref="DomainError"/>,
        /// <see cref="NotFoundException"/>, a refused input and a body that cannot be read (both 400 with <c>errors</c>
        /// by member as named in JSON), work cancelled by the shutdown, and any other exception as 500. The message of an
        /// exception goes to the log and, except in Development, never to the client. Use it with <c>UseErrorHandling</c>. Add an
        /// <see cref="Microsoft.AspNetCore.Diagnostics.IExceptionHandler"/> for an exception of your own; the order does
        /// not matter while no two handlers take the same exception.
        /// </summary>
        /// <param name="problemTypePrefix">
        /// Precedes every relative <c>type</c>, the kinds of <see cref="ProblemTypes"/> and the application's own:
        /// <c>urn:shop:problems:</c> gives <c>urn:shop:problems:not-found</c>.
        /// </param>
        public WebApplicationBuilder AddErrorHandling(string problemTypePrefix)
        {
            var services = builder.Services;
            var exposesExceptions = builder.Environment.IsDevelopment();

            services.AddProblemDetails(options => options.CustomizeProblemDetails = context =>
            {
                NameTheRequest(context);
                NameTheMembersAsInJson(context);
                PrefixTheKind(context.ProblemDetails, problemTypePrefix);
                if (exposesExceptions)
                    AddTheException(context);
            });
            services.Configure<RouteHandlerOptions>(ThrowOnBadRequestInEveryEnvironment);
            services.Configure<ExceptionHandlerOptions>(LogEveryServerFaultAndNothingElse);

            services.AddScopeCancellation();
            services.AddExceptionHandler<DomainErrorHandler>();
            services.AddExceptionHandler<NotFoundExceptionHandler>();
            services.AddExceptionHandler<BadRequestExceptionHandler>();
            services.AddExceptionHandler<InputValidationExceptionHandler>();
            services.AddExceptionHandler<ShutdownExceptionHandler>();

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

    private static void NameTheMembersAsInJson(ProblemDetailsContext context)
    {
        if (context.ProblemDetails is not HttpValidationProblemDetails validation)
            return;

        var naming = context.HttpContext.RequestServices.GetService<IOptions<HttpJsonOptions>>()?.Value.SerializerOptions.PropertyNamingPolicy;
        validation.Type = ProblemTypes.Validation;
        if (naming is not null)
            validation.Errors = validation.Errors.ToDictionary(error => JsonPath(error.Key, naming), error => error.Value);
    }

    private static string JsonPath(string memberPath, JsonNamingPolicy naming) =>
        string.Join('.', memberPath.Split('.').Select(naming.ConvertName));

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

    private static void LogEveryServerFaultAndNothingElse(ExceptionHandlerOptions options) =>
        options.SuppressDiagnosticsCallback = context =>
            context.HttpContext.Response.StatusCode < StatusCodes.Status500InternalServerError;
}
