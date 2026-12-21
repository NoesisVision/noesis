using System.Reflection;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace NoesisVision.TechToolkit.Application;

public static partial class DI
{
    extension(IServiceCollection services)
    {
        /// <summary>
        /// Registers all event handlers found in the assemblies, except open generic ones, such as decorators. An event
        /// can have several handlers; get them all with <c>GetServices</c>.
        /// </summary>
        public IServiceCollection AddEventHandlers(params Assembly[] modules)
        {
            foreach (var handler in ClosedClassesOf(modules))
            foreach (var service in handler.GetInterfaces().Where(service => IsClosing(service, typeof(EventHandler<>))))
                services.TryAddEnumerable(ServiceDescriptor.Scoped(service, handler));

            return services;
        }

        /// <summary>
        /// Wraps all event handlers registered so far, each one on its own. The first decorator runs first. Each
        /// decorator must be an open generic event handler, e.g. <c>typeof(TransactionalEventHandler&lt;&gt;)</c>. It
        /// skips events that its type constraints exclude.
        /// </summary>
        public IServiceCollection DecorateEventHandlersOutermostFirst(params Type[] outermostFirst) =>
            DecorateHandlers(services, outermostFirst, "event handlers", typeof(EventHandler<>));
    }
}
