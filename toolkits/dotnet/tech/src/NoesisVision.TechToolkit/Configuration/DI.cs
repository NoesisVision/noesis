using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Configuration.EnvironmentVariables;
using Microsoft.Extensions.Configuration.KeyPerFile;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Configuration;

[TechnicalService]
public static class DI
{
    // Set it when secrets are mounted elsewhere, e.g. in Kubernetes.
    private const string SecretsDirectoryKey = "SecretsDirectory";
    private const string DockerSecretsDirectory = "/run/secrets";

    extension(WebApplicationBuilder builder)
    {
        /// <summary>
        /// Adds secret files, one per key, from <c>/run/secrets</c> or the directory set in <c>SecretsDirectory</c>,
        /// which may be relative to the content root.
        /// They override appsettings and user secrets. Environment variables and the command line override them.
        /// Fails when the directory in <c>SecretsDirectory</c> does not exist.
        /// </summary>
        public WebApplicationBuilder AddConfiguration()
        {
            var configured = builder.Configuration[SecretsDirectoryKey];
            var directory = Path.GetFullPath(configured ?? DockerSecretsDirectory, builder.Environment.ContentRootPath);
            if (configured is not null && (string.IsNullOrWhiteSpace(configured) || !Directory.Exists(directory)))
                throw new InvalidOperationException($"{SecretsDirectoryKey} is set to '{configured}', which does not exist.");

            var secretFiles = new KeyPerFileConfigurationSource
            {
                FileProvider = Directory.Exists(directory) ? new PhysicalFileProvider(directory) : null,
                Optional = true,
                // Options and the data source keep their first values, so a changed secret needs a restart anyway.
                ReloadOnChange = false
            };

            var sources = builder.Configuration.Sources;
            var environmentVariables = sources.Last(source => source is EnvironmentVariablesConfigurationSource { Prefix: null or "" });
            sources.Insert(sources.IndexOf(environmentVariables), secretFiles);

            return builder;
        }
    }

    extension(IServiceCollection services)
    {
        /// <summary>Binds options to a configuration section and stops the startup when they are invalid.</summary>
        public OptionsBuilder<TOptions> AddValidatedOptions<TOptions>(string section)
            where TOptions : class =>
            services.AddOptions<TOptions>()
                .BindConfiguration(section)
                .ValidateDataAnnotations()
                .ValidateOnStart();
    }

    extension(WebApplication app)
    {
        /// <summary>
        /// Checks all options added with <c>AddValidatedOptions</c> and reports every error in one message. Call it
        /// right after <c>Build()</c>; otherwise they are checked only when the host starts.
        /// </summary>
        public Task ValidateConfiguration()
        {
            // .NET 10 has no async validator yet.
            try
            {
                if (app.Services.GetService<IStartupValidator>() is { } validator)
                {
                    validator.Validate();
                }
            }
            catch (Exception exception) when (FailuresOf(exception) is { Length: > 0 } failures)
            {
                throw new InvalidOperationException(
                    $"Configuration of environment '{app.Environment.EnvironmentName}' is invalid:"
                    + string.Concat(failures.Select(failure => $"{Environment.NewLine}  - {failure}")));
            }

            return Task.CompletedTask;
        }
    }

    private static string[] FailuresOf(Exception exception) => exception switch
    {
        OptionsValidationException invalid => [.. invalid.Failures],
        AggregateException aggregate =>
        [
            .. aggregate.InnerExceptions.SelectMany(inner => FailuresOf(inner) is { Length: > 0 } failures ? failures : [inner.Message])
        ],
        _ => []
    };
}
