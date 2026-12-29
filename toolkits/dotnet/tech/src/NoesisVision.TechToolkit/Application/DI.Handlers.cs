using System.Reflection;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;

namespace NoesisVision.TechToolkit.Application;

public static partial class DI
{
    private static IServiceCollection AddOnlyHandlers(IServiceCollection services, Assembly[] modules, Func<Type, bool> isHandler)
    {
        foreach (var handler in ClosedClassesOf(modules))
        foreach (var service in handler.GetInterfaces().Where(isHandler))
        {
            if (services.Any(existing => existing is { IsKeyedService: false } && existing.ServiceType == service))
                throw new InvalidOperationException(
                    $"Convention conflict: {service} is implemented by {handler} and by a handler registered before it. " +
                    "Exactly one implementation is allowed.");

            AddHandler(services, service, handler);
        }

        return services;
    }

    private static void AddHandler(IServiceCollection services, Type service, Type handler) =>
        AddHandlerMethod.MakeGenericMethod(service).Invoke(null, BindingFlags.DoNotWrapExceptions, null, [services, handler], null);

    private static readonly MethodInfo AddHandlerMethod =
        typeof(DI).GetMethod(nameof(AddHandlerOf), BindingFlags.NonPublic | BindingFlags.Static)!;

    /// <summary>The key hides the undecorated handler, so that nobody injects it by mistake.</summary>
    private static void AddHandlerOf<TService>(IServiceCollection services, Type handler)
        where TService : class
    {
        services.TryAddSingleton<Decorators>();
        services.Add(ServiceDescriptor.DescribeKeyed(typeof(TService), handler, handler, ServiceLifetime.Scoped));
        var decorated = ServiceDescriptor.Scoped(provider => provider.GetRequiredService<Decorators>().Decorate(
            provider.GetRequiredKeyedService<TService>(handler), provider, decorator => (TService)decorator));
        services.Add(decorated);
        services.AddSingleton(new RegisteredHandler(decorated));
    }

    private static IServiceCollection Decorate(
        IServiceCollection services, Type[] outermostFirst, string kind, params (Type Decorator, Type Service)[] contracts)
    {
        foreach (var decorator in outermostFirst)
            services.AddSingleton(new Decoration(ServiceDecoratedBy(decorator, kind, contracts), decorator));

        return services;
    }

    private static IServiceCollection RefuseHandlersRegisteredByHand(IServiceCollection services)
    {
        services.TryAddSingleton<Decorators>();
        services.TryAddEnumerable(ServiceDescriptor.Singleton<IHostedService, HandlersRegisteredByHand>(provider => new(
            services, provider.GetServices<RegisteredHandler>(), provider.GetRequiredService<Decorators>())));

        return services;
    }

    private static Type ServiceDecoratedBy(Type decorator, string kind, (Type Decorator, Type Service)[] contracts)
    {
        if (decorator.IsAssignableTo(typeof(IDisposable)) || decorator.IsAssignableTo(typeof(IAsyncDisposable)))
            throw new InvalidOperationException(
                $"{decorator} cannot decorate {kind}: nobody disposes of a decorator. Inject what it has to dispose of.");

        foreach (var contract in contracts)
        {
            if (decorator.IsGenericTypeDefinition && decorator.GetInterfaces().Any(implemented =>
                    IsClosing(implemented, contract.Decorator) &&
                    implemented.GenericTypeArguments.SequenceEqual(decorator.GetGenericArguments())))
                return contract.Service;
        }

        throw new InvalidOperationException(
            $"{decorator} cannot decorate {kind}: it must be an open generic class implementing " +
            $"{string.Join(" or ", contracts.Select(contract => contract.Decorator.Name))} with its own type parameters, in their order.");
    }

    private static IEnumerable<Type> ClosedClassesOf(Assembly[] modules) => modules
        .SelectMany(module => module.GetTypes())
        .Where(type => type is { IsClass: true, IsAbstract: false } && IsClosed(type));

    internal static bool IsClosing(Type service, Type openGeneric) =>
        service.IsGenericType && service.GetGenericTypeDefinition() == openGeneric;

    private static bool IsClosed(Type type) => !type.IsGenericTypeDefinition;
}
