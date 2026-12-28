using Asp.Versioning;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Api.Endpoints;

[TechnicalService]
public static partial class DI
{
    extension(WebApplicationBuilder builder)
    {
        /// <summary>
        /// Reads the version of an endpoint from the last segment of its route, e.g. <c>/orders/v2</c>. Map the versions
        /// with <see cref="VersionedEndpoints"/>. Every response reports the versions of its endpoint, and a deprecated
        /// version also its <c>Deprecation</c> and <c>Sunset</c>. Call <c>UseApiVersions</c>.
        /// </summary>
        public WebApplicationBuilder AddApiVersions()
        {
            builder.Services
                .AddApiVersioning(options =>
                {
                    options.ApiVersionReader = new UrlSegmentApiVersionReader();
                    options.ReportApiVersions = true;
                })
                .AddApiExplorer(options =>
                {
                    options.SubstituteApiVersionInUrl = true;
                });

            return builder;
        }
    }

    extension(WebApplication app)
    {
        /// <summary>
        /// Keeps the version headers on a problem that an exception handler writes, since the exception handler
        /// middleware clears them. Call it after <c>UseErrorHandling</c>.
        /// </summary>
        public WebApplication UseApiVersions()
        {
            app.Use((context, next) =>
            {
                if (context.GetEndpoint() is { } endpoint
                    && endpoint.Metadata.GetMetadata<ApiVersionMetadata>() is { } metadata
                    && context.Features.Get<IApiVersioningFeature>() is { } versioning)
                {
                    var requested = versioning.RequestedApiVersion;

                    context.Response.OnStarting(() =>
                    {
                        if (WasClearedByTheExceptionHandler(context))
                            ReportAgain(context, endpoint, metadata, versioning, requested);
                        return Task.CompletedTask;
                    });
                }

                return next(context);
            });

            return app;
        }
    }

    private static bool WasClearedByTheExceptionHandler(HttpContext context) => context.GetEndpoint() is null;

    private static void ReportAgain(
        HttpContext context,
        Endpoint endpoint,
        ApiVersionMetadata metadata,
        IApiVersioningFeature versioning,
        ApiVersion? requested)
    {
        versioning.RequestedApiVersion = requested;
        context.SetEndpoint(endpoint);
        try
        {
            context.RequestServices.GetRequiredService<IReportApiVersions>()
                .Report(context.Response, metadata.Map(ApiVersionMapping.Explicit | ApiVersionMapping.Implicit));
        }
        finally
        {
            context.SetEndpoint(null);
        }
    }
}
