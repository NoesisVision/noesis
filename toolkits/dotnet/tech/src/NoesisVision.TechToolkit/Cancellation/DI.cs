using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Configuration;

namespace NoesisVision.TechToolkit.Cancellation;

[TechnicalService]
public static class DI
{
    extension(IServiceCollection services)
    {
        /// <summary>Registers <see cref="CancellationProvider"/>. Can be called more than once.</summary>
        public IServiceCollection AddScopeCancellation()
        {
            services.AddOptions<CancellationOptions>();
            services.TryAddSingleton(provider => new ShutdownCancellation(
                provider.GetService<IHostApplicationLifetime>(),
                provider.GetRequiredService<IOptions<CancellationOptions>>().Value
                    .GracePeriodWithin(provider.GetRequiredService<IOptions<HostOptions>>().Value.ShutdownTimeout)));
            services.TryAddScoped(provider => new ScopeCancellation(provider.GetRequiredService<ShutdownCancellation>().Token));
            services.TryAddScoped<CancellationProvider>(provider => provider.GetRequiredService<ScopeCancellation>());

            return services;
        }
    }

    extension(WebApplicationBuilder builder)
    {
        /// <summary>
        /// Registers <see cref="CancellationProvider"/> with options from configuration. Use it with
        /// <c>UseRequestCancellation</c>.
        /// </summary>
        public WebApplicationBuilder AddRequestCancellation()
        {
            builder.Services.AddValidatedOptions<CancellationOptions>(CancellationOptions.SectionName);
            builder.Services.AddScopeCancellation();

            return builder;
        }
    }

    extension(WebApplication app)
    {
        /// <summary>
        /// Cancels the scope's token when the client disconnects. Call it after <c>UseRequestTimeouts</c>, so that a
        /// timeout cancels it too.
        /// </summary>
        public WebApplication UseRequestCancellation()
        {
            app.Use((context, next) =>
            {
                context.RequestServices.GetRequiredService<ScopeCancellation>().CancelWhen(context.RequestAborted);
                return next(context);
            });

            return app;
        }
    }
}
