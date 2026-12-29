using System.Collections.Concurrent;
using Microsoft.Extensions.DependencyInjection;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Application;

/// <summary>
/// Puts the decorators around a handler or a use case when the container creates it, so it does not matter which of them
/// was registered first.
/// </summary>
[TechnicalService]
internal sealed class Decorators(IEnumerable<Decoration> outermostFirst)
{
    private readonly Decoration[] _innermostFirst = [.. outermostFirst.Distinct().Reverse()];
    private readonly ConcurrentDictionary<Type, (Type Decorator, ObjectFactory Create)[]> _ofService = [];

    public TService Decorate<TService>(TService undecorated, IServiceProvider provider, Func<object, TService> asService)
        where TService : class
    {
        var decorated = undecorated;
        foreach (var (_, create) in Of(typeof(TService)))
            decorated = asService(create(provider, [decorated]));

        return decorated;
    }

    /// <summary>False when somebody registered the service without the toolkit, which leaves it without decorators.</summary>
    public bool AreAround(object instance, Type service) =>
        Of(service) is not [.., var outermost]
        || ((instance as Delegate)?.Target ?? instance).GetType() == outermost.Decorator;

    public bool AnyFor(Type service) =>
        service.IsGenericTypeDefinition ? _innermostFirst.Any(each => each.Service == service) : Of(service) is not [];

    private (Type Decorator, ObjectFactory Create)[] Of(Type service) => _ofService.GetOrAdd(service, closed =>
    [
        .. _innermostFirst
            .Where(each => each.Service == closed.GetGenericTypeDefinition())
            .Select(each => Closed(each.Decorator, closed.GenericTypeArguments))
            .OfType<Type>()
            .Select(decorator => (decorator, ActivatorUtilities.CreateFactory(decorator, [closed])))
    ]);

    private static Type? Closed(Type decorator, Type[] arguments)
    {
        try
        {
            return decorator.MakeGenericType(arguments);
        }
        catch (ArgumentException)
        {
            // The type constraints exclude this message.
            return null;
        }
    }
}
