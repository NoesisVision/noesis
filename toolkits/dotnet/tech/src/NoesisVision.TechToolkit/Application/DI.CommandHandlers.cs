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
        /// Wraps every command handler, also one that <c>AddCommandHandlers</c> registers later. The first decorator
        /// runs first, and those of a later call run inside those of an earlier one. A decorator added twice runs once.
        /// Each one must be an open generic command handler and wraps only handlers of the same interface, so pass both versions:
        /// <c>typeof(TransactionalCommandHandler&lt;&gt;)</c> and <c>typeof(TransactionalCommandHandler&lt;,&gt;)</c>.
        /// A decorator skips commands that its type constraints exclude.
        /// </summary>
        public IServiceCollection DecorateCommandHandlersOutermostFirst(params Type[] outermostFirst) =>
            Decorate(services, outermostFirst, "command handlers",
                (typeof(CommandHandler<>), typeof(CommandHandler<>)), (typeof(CommandHandler<,>), typeof(CommandHandler<,>)));
    }

    extension(WebApplication app)
    {
        /// <summary>
        /// Fails when a command in the assemblies has no handler, or its handler cannot be created.
        /// <c>ValidateOnBuild</c> does not check decorated handlers.
        /// </summary>
        public async Task VerifyCommandHandlers(params Assembly[] modules)
        {
            var classes = modules
                .SelectMany(module => module.GetTypes())
                .Where(type => type is { IsClass: true, IsAbstract: false })
                .ToList();
            var handlers = classes
                .Where(IsClosed)
                .SelectMany(type => type.GetInterfaces().Where(IsCommandHandler))
                .ToLookup(handler => handler.GenericTypeArguments[0]);

            await Verify(app.Services, "Command handlers", classes
                .Where(type => type.IsAssignableTo(typeof(Command)))
                .SelectMany(command => handlers[command].DefaultIfEmpty(typeof(CommandHandler<>).MakeGenericType(command)))
                .Distinct());
        }
    }

    private static bool IsCommandHandler(Type service) =>
        IsClosing(service, typeof(CommandHandler<>)) || IsClosing(service, typeof(CommandHandler<,>));
}
