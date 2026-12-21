using System.Reflection;
using Microsoft.Extensions.DependencyInjection;

namespace NoesisVision.TechToolkit.Application;

public static partial class DI
{
    private static IServiceCollection AddOnlyHandlers(IServiceCollection services, Assembly[] modules, Func<Type, bool> isHandler)
    {
        foreach (var handler in ClosedClassesOf(modules))
        foreach (var service in handler.GetInterfaces().Where(isHandler))
        {
            if (services.FirstOrDefault(existing => existing is { IsKeyedService: false } && existing.ServiceType == service) is { } existing)
            {
                throw new InvalidOperationException(
                    $"Convention conflict: {service} is implemented by both " +
                    $"{existing.ImplementationType?.ToString() ?? "an explicit registration"} and {handler}. " +
                    "Exactly one implementation is allowed.");
            }

            services.AddScoped(service, handler);
        }

        return services;
    }

    private static IServiceCollection DecorateHandlers(
        IServiceCollection services, Type[] outermostFirst, string kind, params Type[] handlers)
    {
        foreach (var decorator in outermostFirst.Reverse())
        {
            var handler = HandlerDecoratedBy(decorator, kind, handlers);
            for (var index = 0; index < services.Count; index++)
            {
                if (services[index] is { IsKeyedService: false } registered &&
                    IsClosing(registered.ServiceType, handler) &&
                    Closed(decorator, registered.ServiceType) is { } closedDecorator)
                {
                    var key = new object();
                    services[index] = Decorating(registered.ServiceType, key, closedDecorator, registered.Lifetime);
                    services.Add(Keyed(registered, key));
                }
            }
        }

        return services;
    }

    private static Type HandlerDecoratedBy(Type decorator, string kind, Type[] handlers) =>
        decorator.IsGenericTypeDefinition &&
        handlers.FirstOrDefault(handler => decorator.GetInterfaces().Any(implemented =>
            IsClosing(implemented, handler) &&
            implemented.GenericTypeArguments.SequenceEqual(decorator.GetGenericArguments()))) is { } decorated
            ? decorated
            : throw new InvalidOperationException(
                $"{decorator} cannot decorate {kind}: it must be an open generic class implementing " +
                $"{string.Join(" or ", handlers.Select(handler => handler.Name))} with its own type parameters, in their order.");

    private static Type? Closed(Type decorator, Type handler)
    {
        try
        {
            return decorator.MakeGenericType(handler.GenericTypeArguments);
        }
        catch (ArgumentException)
        {
            // The type constraints exclude this message.
            return null;
        }
    }

    private static ServiceDescriptor Decorating(Type handler, object key, Type decorator, ServiceLifetime lifetime)
    {
        var create = ActivatorUtilities.CreateFactory(decorator, [handler]);
        return ServiceDescriptor.Describe(
            handler, provider => create(provider, [provider.GetRequiredKeyedService(handler, key)]), lifetime);
    }

    private static ServiceDescriptor Keyed(ServiceDescriptor service, object key) => service switch
    {
        { ImplementationType: { } type } => new ServiceDescriptor(service.ServiceType, key, type, service.Lifetime),
        { ImplementationInstance: { } instance } => new ServiceDescriptor(service.ServiceType, key, instance),
        _ => new ServiceDescriptor(
            service.ServiceType, key, (provider, _) => service.ImplementationFactory!(provider), service.Lifetime)
    };

    private static IEnumerable<Type> ClosedClassesOf(Assembly[] modules) => modules
        .SelectMany(module => module.GetTypes())
        .Where(type => type is { IsClass: true, IsAbstract: false } && IsClosed(type));

    private static bool IsClosing(Type service, Type openGeneric) =>
        service.IsGenericType && service.GetGenericTypeDefinition() == openGeneric;

    private static bool IsClosed(Type type) => !type.IsGenericTypeDefinition;
}
