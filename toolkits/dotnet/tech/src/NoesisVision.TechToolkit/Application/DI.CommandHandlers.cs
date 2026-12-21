using System.Reflection;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.DependencyInjection;

namespace NoesisVision.TechToolkit.Application;

public static partial class DI
{
    extension(IServiceCollection services)
    {
        /// <summary>
        /// Registers all command handlers found in the assemblies, except open generic ones, such as decorators. Fails
        /// when two classes implement the same handler interface.
        /// </summary>
        public IServiceCollection AddCommandHandlers(params Assembly[] modules) =>
            AddOnlyHandlers(services, modules, IsCommandHandler);

        /// <summary>
        /// Wraps all command handlers registered so far. The first decorator runs first. Each one must be an open
        /// generic command handler and wraps only handlers of the same interface, so pass both versions:
        /// <c>typeof(TransactionalCommandHandler&lt;&gt;)</c> and <c>typeof(TransactionalCommandHandler&lt;,&gt;)</c>.
        /// A decorator skips commands that its type constraints exclude.
        /// </summary>
        public IServiceCollection DecorateCommandHandlersOutermostFirst(params Type[] outermostFirst) =>
            DecorateHandlers(services, outermostFirst, "command handlers", typeof(CommandHandler<>), typeof(CommandHandler<,>));
    }

    extension(WebApplication app)
    {
        /// <summary>
        /// Fails when a command in the assemblies has no handler, or its handler cannot be created.
        /// <c>ValidateOnBuild</c> does not check decorated handlers.
        /// </summary>
        public async Task VerifyCommandHandlers(params Assembly[] modules)
        {
            await using var scope = app.Services.CreateAsyncScope();

            var classes = modules
                .SelectMany(module => module.GetTypes())
                .Where(type => type is { IsClass: true, IsAbstract: false })
                .ToList();
            var handlers = classes
                .Where(IsClosed)
                .SelectMany(type => type.GetInterfaces().Where(IsCommandHandler))
                .ToLookup(handler => handler.GenericTypeArguments[0]);

            var failures = classes
                .Where(type => type.IsAssignableTo(typeof(Command)))
                .SelectMany(command => handlers[command].DefaultIfEmpty(typeof(CommandHandler<>).MakeGenericType(command)))
                .Distinct()
                .Select(handler => FailureOf(scope.ServiceProvider, handler))
                .OfType<string>()
                .ToList();

            if (failures is not [])
            {
                throw new InvalidOperationException(
                    $"Command handlers are not wired correctly:{Environment.NewLine}{string.Join(Environment.NewLine, failures)}");
            }
        }
    }

    private static bool IsCommandHandler(Type service) =>
        IsClosing(service, typeof(CommandHandler<>)) || IsClosing(service, typeof(CommandHandler<,>));

    private static string? FailureOf(IServiceProvider scope, Type handler)
    {
        try
        {
            scope.GetRequiredService(handler);
            return null;
        }
        catch (InvalidOperationException exception)
        {
            return $" - {handler}: {exception.Message}";
        }
    }
}
