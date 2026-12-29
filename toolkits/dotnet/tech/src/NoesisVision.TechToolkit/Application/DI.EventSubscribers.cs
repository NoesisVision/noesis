using System.Reflection;
using Microsoft.Extensions.DependencyInjection;

namespace NoesisVision.TechToolkit.Application;

public static partial class DI
{
    extension(IServiceCollection services)
    {
        /// <summary>
        /// Registers all event subscribers found in the assemblies, except open generic ones, such as decorators. An event
        /// can have several subscribers; get them all with <c>GetServices</c>.
        /// </summary>
        public IServiceCollection AddEventSubscribers(params Assembly[] modules)
        {
            foreach (var subscriber in ClosedClassesOf(modules))
            foreach (var service in subscriber.GetInterfaces().Where(service => IsClosing(service, typeof(EventSubscriber<>))))
            {
                var registered = services.Where(existing => existing.ServiceType == service).ToList();
                if (registered.Any(existing => !existing.IsKeyedService && existing.ImplementationType == subscriber))
                    throw new InvalidOperationException(
                        $"{subscriber} is registered by hand as {service}, which leaves it without decorators. Remove that registration.");
                if (!registered.Any(existing => existing.IsKeyedService && subscriber.Equals(existing.ServiceKey)))
                    AddHandler(services, service, subscriber);
            }

            return services;
        }

        /// <summary>
        /// Wraps every event subscriber on its own, also one that <c>AddEventSubscribers</c> registers later. The first
        /// decorator runs first, and those of a later call run inside those of an earlier one. A decorator added twice
        /// runs once. Each one must be an open generic event subscriber, e.g.
        /// <c>typeof(TransactionalEventSubscriber&lt;&gt;)</c>. It skips events that its type constraints exclude.
        /// The application does not start when an event subscriber is registered without <c>AddEventSubscribers</c>, because
        /// that subscriber gets no decorators.
        /// </summary>
        public IServiceCollection DecorateEventSubscribersOutermostFirst(params Type[] outermostFirst) =>
            RefuseHandlersRegisteredByHand(
                Decorate(services, outermostFirst, "event subscribers", (typeof(EventSubscriber<>), typeof(EventSubscriber<>))));
    }
}
