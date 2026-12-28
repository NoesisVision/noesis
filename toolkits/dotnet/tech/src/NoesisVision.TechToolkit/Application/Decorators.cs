using System.Reflection;
using Microsoft.Extensions.DependencyInjection;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Application;

/// <summary>
/// The decorators of a service collection. Every registration takes them off first and puts them on again at the end, so
/// each handler and use case gets all of them, whatever the order of the calls, and none of them twice.
/// </summary>
[TechnicalService]
internal sealed class Decorators
{
    private readonly List<(Type Service, Type Decorator)> _outermostFirst = [];
    private readonly List<(ServiceDescriptor Decorated, ServiceDescriptor Original)> _applied = [];
    private readonly List<ServiceDescriptor> _inner = [];
    private readonly Dictionary<Type, ObjectFactory> _factories = [];

    public static IServiceCollection Add(IServiceCollection services, IEnumerable<(Type Service, Type Decorator)> outermostFirst)
    {
        if (Of(services) is not { } decorators)
            services.AddSingleton(decorators = new Decorators());

        decorators.TakeOff(services);
        decorators._outermostFirst.AddRange(outermostFirst.Except(decorators._outermostFirst));
        decorators.PutOn(services);

        return services;
    }

    /// <summary>Runs <paramref name="register"/> on the services without their decorators, and then decorates them all.</summary>
    public static IServiceCollection Register(IServiceCollection services, Action register)
    {
        var decorators = Of(services);

        decorators?.TakeOff(services);
        register();
        decorators?.PutOn(services);

        return services;
    }

    private static Decorators? Of(IServiceCollection services) => services
        .FirstOrDefault(service => service.ServiceType == typeof(Decorators))?.ImplementationInstance as Decorators;

    private void TakeOff(IServiceCollection services)
    {
        foreach (var (decorated, original) in _applied)
        {
            if (services.IndexOf(decorated) is >= 0 and var index)
                services[index] = original;
        }

        foreach (var inner in _inner)
            services.Remove(inner);

        _applied.Clear();
        _inner.Clear();
    }

    private void PutOn(IServiceCollection services)
    {
        for (int index = 0, count = services.Count; index < count; index++)
        {
            var original = services[index];
            if (original is not { IsKeyedService: false, ServiceType.IsGenericType: true })
                continue;

            var decorated = Decorated(original);
            if (decorated == original)
                continue;

            services[index] = decorated;
            _applied.Add((decorated, original));
        }

        foreach (var inner in _inner)
            services.Add(inner);
    }

    private ServiceDescriptor Decorated(ServiceDescriptor original)
    {
        var service = original.ServiceType.GetGenericTypeDefinition();

        return _outermostFirst
            .Where(each => each.Service == service)
            .Reverse()
            .Aggregate(original, (inner, each) => service == typeof(UseCase<,>)
                ? DecoratedUseCase(inner, each.Decorator)
                : DecoratedHandler(inner, each.Decorator));
    }

    private ServiceDescriptor DecoratedHandler(ServiceDescriptor inner, Type decorator)
    {
        if (Closed(decorator, inner.ServiceType) is not { } closed)
            return inner;

        var handler = inner.ServiceType;
        var key = new object();
        var create = FactoryOf(closed, handler);
        _inner.Add(Keyed(inner, key));

        return ServiceDescriptor.Describe(
            handler, provider => create(provider, [provider.GetRequiredKeyedService(handler, key)]), inner.Lifetime);
    }

    private ServiceDescriptor DecoratedUseCase(ServiceDescriptor inner, Type decorator)
    {
        var types = inner.ServiceType.GenericTypeArguments;
        var create = FactoryOf(decorator.MakeGenericType(types), inner.ServiceType);

        return (ServiceDescriptor)DecoratedUseCaseMethod.MakeGenericMethod(types).Invoke(null, [inner, create])!;
    }

    private static readonly MethodInfo DecoratedUseCaseMethod =
        typeof(Decorators).GetMethod(nameof(DecoratedUseCaseOf), BindingFlags.NonPublic | BindingFlags.Static)!;

    private static ServiceDescriptor DecoratedUseCaseOf<TInput, TOutput>(ServiceDescriptor inner, ObjectFactory create) =>
        ServiceDescriptor.Describe(inner.ServiceType, provider =>
        {
            var useCase = inner.ImplementationInstance ?? inner.ImplementationFactory!(provider);
            var decorated = (UseCaseDecorator<TInput, TOutput>)create(provider, [useCase]);
            return new UseCase<TInput, TOutput>(decorated.Run);
        }, inner.Lifetime);

    private ObjectFactory FactoryOf(Type decorator, Type decorated)
    {
        if (!_factories.TryGetValue(decorator, out var factory))
            _factories[decorator] = factory = ActivatorUtilities.CreateFactory(decorator, [decorated]);

        return factory;
    }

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

    private static ServiceDescriptor Keyed(ServiceDescriptor service, object key) => service switch
    {
        { ImplementationType: { } type } => new ServiceDescriptor(service.ServiceType, key, type, service.Lifetime),
        { ImplementationInstance: { } instance } => new ServiceDescriptor(service.ServiceType, key, instance),
        _ => new ServiceDescriptor(
            service.ServiceType, key, (provider, _) => service.ImplementationFactory!(provider), service.Lifetime)
    };
}
