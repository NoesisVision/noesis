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
    public bool AreAround(object instance, Type service) =>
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
        var decorated = ServiceDescriptor.Scoped(provider => provider.GetRequiredService<Decorators>().Decorate(
            provider.GetRequiredKeyedService<TService>(handler), provider, decorator => (TService)decorator));
        services.Add(decorated);
        services.AddSingleton(new RegisteredHandler(decorated));
    }
```

**The rule is now simple: the toolkit decorates what the toolkit registers.** `VerifyUseCases` and `VerifyCommandHandlers`
compare the outermost object with the outermost decorator, and name a service that somebody registered over it. A disposable
decorator is refused, with the advice to inject what it has to dispose of.

### Startup error for event and query handlers

`VerifyUseCases` and `VerifyCommandHandlers` do not see event and query handlers. When these have decorators, the application does not start with
a handler that is registered by hand. The check compares registrations and creates no handler. A handler whose event or query has no
decorator may be registered by hand.

```csharp
    public Task StartingAsync(CancellationToken cancellationToken)
    {
        var ofTheToolkit = registered.Select(handler => handler.Registration).ToHashSet();
        var failures = services
            .Where(service => IsEventOrQueryHandler(service) && !ofTheToolkit.Contains(service) && decorators.AnyFor(service.ServiceType))
            .Select(service => $" - {service.ServiceType}{NameOf(service)}")
            .ToList();

        return failures is []
            ? Task.CompletedTask
            : throw new InvalidOperationException(
                "Handlers registered by hand get no decorators. Let AddEventHandlers or AddQueryHandlers register them:" +
                $"{Environment.NewLine}{string.Join(Environment.NewLine, failures)}");
    }
```

## Measured

.NET 10, Release, AMD Ryzen 5 7640U, processes of both versions in turn. The application has 20 modules with 200 use cases and about 200 command and
event handlers, and real decorators for validation and transactions. `PlaceOrder` has five dependencies. The numbers are medians, before the
startup error was added.

| Create one service with its scope and dependencies |          Before |           After |
| -------------------------------------------------- | --------------: | --------------: |
| `PlaceOrder` use case                              | 2.03 µs, 2568 B | 2.08 µs, 2592 B |
| Query use case with one dependency                 | 1.24 µs, 1456 B | 1.19 µs, 1480 B |
| `PlaceOrder` command handler                       | 2.10 µs, 3968 B | 1.84 µs, 2288 B |
| Query handler with one decorator                   | 0.63 µs, 1056 B | 0.70 µs, 1056 B |
| Event with three handlers                          | 1.60 µs, 2248 B | 1.82 µs, 2248 B |
| `PlaceOrder` use case, 12 threads at once          |         4.87 µs |         5.40 µs |

| HTTP request for `PlaceOrder`  |           Before |            After |
| ------------------------------ | ---------------: | ---------------: |
| With PostgreSQL, median        |          1514 µs |          1557 µs |
| With PostgreSQL, 12 clients    |  4581 requests/s |  4525 requests/s |
| Without a database, median     |           118 µs |           121 µs |
| Without a database, p99        |           277 µs |           304 µs |
| Without a database, 12 clients | 86700 requests/s | 81200 requests/s |

| Startup, 407 services          | Before |  After |
| ------------------------------ | -----: | -----: |
| Registration                   | 438 ms |  41 ms |
| First creation of each service | 316 ms | 616 ms |
| All                            | 766 ms | 669 ms |

The ranges of the single runs overlap for all HTTP requests. Without a database, p99 and throughput were worse in both series, so a loss of a few
percent is possible there. The work of the first creation moves from the registration, about 0.7 ms per service. `VerifyUseCases` and
`VerifyCommandHandlers` do it at startup; for an event or a query, the first request does.

A version without the dictionary, with one `Decorators<TService>` per service, was not faster.

## What changes for a caller

- A handler or use case that is registered by hand gets no decorators, in either order. Nothing in the example application
  or in the toolkits does this. Verification reports use cases and command handlers, and the application does not start with such an event
  or query handler.
- A spec that replaces a _decorated_ use case with a fake fails `VerifyUseCases`, and one that replaces a decorated event or query handler stops the
  startup. None does today. Fake what the handler depends on.
- A circular dependency through an undecorated handler now hangs instead of being reported, as it already did through a
  decorated one. Any factory registration has this limit.

## Rejected on the way

- **One mutable `Decorators` object, captured by the factories.** The first prototype did this. Decorating a copied
  collection then changed a provider that was already built.
- **Registering the handler class as a service of its own.** `AddEventHandlers` then skipped a class that
  `AddCommandHandlers` had registered, and its events were lost silently.
- **One decorator contract for use cases and handlers.** It needs an adapter per handler interface, about as many classes as it
  removes.
