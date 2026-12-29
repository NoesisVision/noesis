# 5. Decorate a use case when it is created, not when it is registered

**Component:** registration, decorators and verification of use cases and handlers.
**Kind:** redesign and bug fixes. **Breaking:** a registration by hand is no longer decorated, see below.

## What is wrong today

`Decorators` rewrites the service collection. Every registration takes all decorators off, registers, and puts them on again,
with four lists that must stay in step and a separate path for handlers and for use cases. This is the hardest code of the
package to follow, and it has gaps:

| Case                                                    | Today                                                                        |
| ------------------------------------------------------- | ---------------------------------------------------------------------------- |
| A use case decorator with a type constraint             | `ArgumentException` at registration; a handler decorator is skipped          |
| A use case decorator with swapped type parameters       | accepted, fails when the use case is resolved                                |
| A use case registered by hand                           | decorated when registered before the decorators, silently **not** when after |
| `[FromKeyedServices("eu")] Tax tax` in a behavior       | ignored: the unkeyed service is injected without a word                      |
| A dependency that throws `ArgumentException`            | `VerifyUseCases` stops there and names no use case                           |
| `AddBehaviorsOf` on a service without a public behavior | registers nothing and says nothing                                           |
| A disposable use case decorator                         | never disposed                                                               |

An absent `TransactionalUseCase` is the dangerous one: nothing fails, but nothing is rolled back either.

## Proposal

A decorator is plain data in the container:

```csharp
internal sealed record Decoration(Type Service, Type Decorator);
```

The container builds the chain when it creates the service. The order of the registrations cannot matter any more, a built
provider cannot change later, and use cases and handlers share one path:

```csharp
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
    public bool Wrap(Type service, object instance) =>
        Of(service) is not [.., var outermost]
        || ((instance as Delegate)?.Target ?? instance).GetType() == outermost.Decorator;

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
```

The registration of a use case is typed, so reflection runs once, at startup:

```csharp
    private static void AddUseCaseOf<TInput, TOutput>(IServiceCollection services, MethodInfo factory)
    {
        var create = MethodInvoker.Create(factory);
        var dependencies = factory.GetParameters().Select(DependencyOf).ToArray();

        services.TryAddSingleton<Decorators>();
        services.AddScoped(provider => provider.GetRequiredService<Decorators>().Decorate(
            (UseCase<TInput, TOutput>)create.Invoke(null, [.. dependencies.Select(dependency => dependency(provider))])!,
            provider, decorator => ((UseCaseDecorator<TInput, TOutput>)decorator).Run));
    }

    private static Func<IServiceProvider, object> DependencyOf(ParameterInfo parameter)
    {
        var type = parameter.ParameterType;

        return parameter.GetCustomAttribute<FromKeyedServicesAttribute>() is { Key: var key }
            ? provider => provider.GetRequiredKeyedService(type, key)
            : provider => provider.GetRequiredService(type);
    }
```

A handler is registered under a key, so nobody can inject the undecorated one by mistake:

```csharp
    /// <summary>The key hides the undecorated handler, so that nobody injects it by mistake.</summary>
    private static void AddHandlerOf<TService>(IServiceCollection services, Type handler)
        where TService : class
    {
        services.TryAddSingleton<Decorators>();
        services.Add(ServiceDescriptor.DescribeKeyed(typeof(TService), handler, handler, ServiceLifetime.Scoped));
        services.AddScoped(provider => provider.GetRequiredService<Decorators>().Decorate(
            provider.GetRequiredKeyedService<TService>(handler), provider, decorator => (TService)decorator));
    }
```

**The rule is now simple: the toolkit decorates what the toolkit registers.** `VerifyUseCases` and `VerifyCommandHandlers`
compare the outermost object with the outermost decorator, and name a service that somebody registered over it. A disposable
decorator is refused, with the advice to inject what it has to dispose of.

## Measured

Scope and resolve, Release, .NET 10, on a loaded machine, so only the order of size counts:

|                                 |            Before |             After |
| ------------------------------- | ----------------: | ----------------: |
| Use case, two decorators        | 304–391 ns, 720 B | 316–450 ns, 744 B |
| Command handler, two decorators | 400–449 ns, 832 B | 273–473 ns, 472 B |

The change is about clarity, not speed. A resolve costs well under a microsecond in both versions.

## What changes for a caller

- A handler or use case that is registered by hand gets no decorators, in either order. Nothing in the example application
  or in the toolkits does this. Verification reports use cases and command handlers. Query and event handlers have no
  verification, but `AddEventHandlers` refuses a handler class that is already registered by hand for its event.
- A spec that replaces a _decorated_ use case with a fake fails `VerifyUseCases`. None does today.
- A circular dependency through an undecorated handler now hangs instead of being reported, as it already did through a
  decorated one. Any factory registration has this limit.

## Rejected on the way

- **One mutable `Decorators` object, captured by the factories.** The first prototype did this. Decorating a copied
  collection then changed a provider that was already built.
- **Registering the handler class as a service of its own.** `AddEventHandlers` then skipped a class that
  `AddCommandHandlers` had registered, and its events were lost silently.
- **One decorator contract for use cases and handlers.** It needs an adapter per handler interface, about as many classes as it
  removes.
