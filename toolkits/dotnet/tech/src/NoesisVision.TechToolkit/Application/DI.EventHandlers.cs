using System.Reflection;
using Microsoft.Extensions.DependencyInjection;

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
            {
                var registered = services.Where(existing => existing.ServiceType == service).ToList();
                if (registered.Any(existing => !existing.IsKeyedService && existing.ImplementationType == handler))
                    throw new InvalidOperationException(
                        $"{handler} is registered by hand as {service}, which leaves it without decorators. Remove that registration.");
                if (!registered.Any(existing => existing.IsKeyedService && handler.Equals(existing.ServiceKey)))
                    AddHandler(services, service, handler);
            }

            return services;
        }

        /// <summary>
        /// Wraps every event handler on its own, also one that <c>AddEventHandlers</c> registers later. The first
        /// decorator runs first, and those of a later call run inside those of an earlier one. A decorator added twice
        /// runs once. Each one must be an open generic event handler, e.g.
        /// <c>typeof(TransactionalEventHandler&lt;&gt;)</c>. It skips events that its type constraints exclude.
        /// The application does not start when an event handler is registered without <c>AddEventHandlers</c>, because
        /// that handler gets no decorators.
        /// </summary>
        public IServiceCollection DecorateEventHandlersOutermostFirst(params Type[] outermostFirst) =>
            RefuseHandlersRegisteredByHand(
                Decorate(services, outermostFirst, "event handlers", (typeof(EventHandler<>), typeof(EventHandler<>))));
    }
}
