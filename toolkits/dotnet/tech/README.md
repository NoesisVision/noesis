# NoesisVision.TechToolkit

Implementation patterns that a Noesis skill writes .NET code with: one
package, which needs the framework reference `Microsoft.AspNetCore.App`.

```bash
dotnet add package NoesisVision.TechToolkit
```

Eight namespaces: `NoesisVision.TechToolkit.Application`, for use cases
and the messages they take, `NoesisVision.TechToolkit.Domain`,
for value objects, root entities and state changes,
`NoesisVision.TechToolkit.Validation`, for the validation of their inputs,
`NoesisVision.TechToolkit.Json`, for value objects in JSON,
`NoesisVision.TechToolkit.Cancellation`, for the scope's cancellation token,
`NoesisVision.TechToolkit.Time`, for the clock,
`NoesisVision.TechToolkit.Configuration`, for validated options, and
`NoesisVision.TechToolkit.Errors`, for the answers to failed requests. The classes of errors and the
stored names of enums stay in `NoesisVision.TechToolkit`.

## A behavior of an application service is a use case

```csharp
[ApplicationService]
public static class WholesaleOrderingService
{
    public static UseCase<PlaceOrder, OrderPlaced> PlaceWholesaleOrder(Order.Repository orders, Clock clock) =>
        async command => { /* ... */ };
}
```

`UseCase<TInput, TOutput>` is a delegate: the use case, with a command or a
query as its input. The public static method that returns it is the
behavior; its parameters are the behavior's dependencies, not its inputs.
The Noesis scanner reads the use case's input and output as the behavior's,
and the BDD toolkit declares the behavior with
`Bdd.Behavior(WholesaleOrderingService.PlaceWholesaleOrder)`.

## Registration

```csharp
builder.Services.AddBehaviorsOf(typeof(WholesaleOrderingService));
```

`DI.AddBehaviorsOf` registers every public static method of the service
that returns a `UseCase` on its own, scoped. Resolving one use case creates
its own dependencies and no others. One input type belongs to one use case,
since the container finds a use case by it: a second behavior that takes the
same input type throws `InvalidOperationException` and names it, and so does a
service without such a method. A parameter can name a keyed dependency:
`[FromKeyedServices("eu")] TaxRates rates`.

```csharp
var app = builder.Build();
app.MapGroup("/api").MapWholesaleOrdering();
await app.VerifyUseCases(); // after the last endpoint is mapped
await app.RunAsync();
```

`VerifyUseCases` stops the startup when a use case cannot be created, and names
every such use case with the dependency it misses. It also names the endpoints
that ask for a use case that nobody registered, because of a forgotten
`AddBehaviorsOf` or another output type. It sees only the endpoints mapped
before the call. ASP.NET stops at the first endpoint whose parameters it cannot
bind, so the next start can name more. Without it, a dependency
that nobody registered shows up in the first request: a behavior is a static
method, so `ValidateOnBuild` does not see its parameters. It creates every use
case that `AddBehaviorsOf` registered, with its dependencies and decorators, in
a scope of its own, and runs none.

## Endpoints

```csharp
var orders = app.MapGroup("/wholesale/orders");
orders.MapPost<PlaceOrder, OrderPlaced>("/placements");
```

- `MapPost<TInput, TOutput>(pattern)` maps a POST endpoint to the use case
  that takes its body. The endpoint asks the container for that use case
  only. `AddErrorHandling` answers its failures.
- `EndpointResults` runs a use case as the last step of an endpoint of your
  own: `placeOrder.CreatedAtRoute(command, routeName, routeValues)` answers 201
  with the path of the route as its `Location`, without a host.

```csharp
orders.MapPost("/", (PlaceOrder command, UseCase<PlaceOrder, OrderPlaced> placeOrder) =>
    placeOrder.CreatedAtRoute(command, "GetOrder", placed => new { orderId = placed.OrderId }));
```

API versions, OpenAPI documents and strict JSON are in the package
`NoesisVision.TechToolkit.Api`.

## Failed requests

```csharp
builder.AddErrorHandling(problemTypePrefix: "urn:shop:problems:");
var app = builder.Build();
app.UseErrorHandling(); // the first middleware
```

Every failed request is answered with problem details (RFC 9457):

| Failure                                                                  | Status              | `type`                                  |
| ------------------------------------------------------------------------ | ------------------- | --------------------------------------- |
| `OperationRefusedError`                                                  | 422, with `code`    | `urn:shop:problems:operation-refused`   |
| `InvalidValueError`                                                      | 400, with `errors`  | `urn:shop:problems:validation`          |
| `CorruptedDataError`, `ImpossibleStateError`                             | 500, no `detail`    | `urn:shop:problems:inconsistent-data`   |
| `NotFoundException`, or `Problems.NotFound` of an endpoint               | 404                 | `urn:shop:problems:not-found`           |
| `InputValidationException`, or a body or a parameter that cannot be read | 400, with `errors`  | `urn:shop:problems:validation`          |
| A request refused before that, such as a body that is too large          | its own, mostly 4xx | link to RFC 9110                        |
| Work that the shutdown cancelled                                         | 503, `Retry-After`  | `urn:shop:problems:service-unavailable` |
| `TemporaryError`, or another failure that can pass                       | 503, `Retry-After`  | `urn:shop:problems:service-unavailable` |
| `TimeoutException`, or another failure with an unknown outcome           | 503                 | `urn:shop:problems:outcome-unknown`     |
| `DesignError`, or any other exception                                    | 500, no `detail`    | link to RFC 9110                        |
| An empty 4xx or 5xx of the framework, such as 401, 404 or 405            | unchanged           | link to RFC 9110                        |

- The message of an exception never reaches the client, except in
  Development. It goes to the log, so it may say what the client must not
  know. `new NotFoundException("Order", id)` logs
  `Order '6f1b…' was not found.`; `new NotFoundException(message)` keeps a
  message as it is.
- A parameter of the route, the query string or a header that cannot be
  read is named in `errors` as well: `{ "orderId": ["unreadable"] }`,
  or `["required"]` when it is left out. A name in its attribute is the one
  in `errors`: `X-Page` for `[FromHeader(Name = "X-Page")]`. JSON that is
  malformed as a whole has the empty name: `{ "": ["unreadable"] }`.
- `AddErrorHandling` prefixes every relative `type`, also one of the
  application's own: `insufficient-funds` becomes
  `urn:shop:problems:insufficient-funds`.
- A `CustomizeProblemDetails` of the application runs before the toolkit's own,
  whichever was added first.
- Clients decide by `type`, `code` and the codes in `errors`, never by `title`
  or `detail`. The `code` of an `OperationRefusedError` is its `Code`. The `type`
  says what the client can do, so no code has a special meaning. For
  `inconsistent-data` it can do nothing: the request is not at fault, and
  repeating it does not help.
- The `errors` of a 400 are codes by member:
  - `required`: the value is left out, or a validation rule finds it null or
    empty;
  - `unreadable`: the value is not of the type that the API expects;
  - `unknown`: the input has no member of this name, and `duplicate`: the member
    is sent more than once, both with `AddStrictJson` of the Api package;
  - the `Code` of the `InvalidValueError` of a value object that refuses its
    value. Read from JSON, it has the name of the member. Thrown later, in a use
    case, it has the empty name: `{ "": ["amount-not-positive"] }`;
  - the code of a validation rule. `WithErrorCode("mixed-currencies")` sets it.
    A rule of FluentValidation without it has its own name:
    `MaximumLength(10)` gives `maximum-length`. A rule written with `Must` or
    `Custom` has no such name and gives `invalid`, so set a code for it.
- Every problem has `instance` and `requestId`, and `traceId` when the request
  is traced. In Development it
  also has `exception`.
- A 5xx is logged once, as an error, and everything else as information. The
  answer says what the client can do, and the log says who has to act: an entry
  has a `Kind`, which an alert can use.

  | `Kind`                              | Who acts                                  |
  | ----------------------------------- | ----------------------------------------- |
  | `corrupted-data`                    | who repairs the data of the resource      |
  | `impossible-state`                  | a developer, to find the cause            |
  | `design-error`                      | a developer, to correct the code          |
  | `operation-refused`                 | the client; the entry also has the `Code` |
  | `validation`                        | the client                                |
  | `not-found`, `unreadable-request`   | the client                                |
  | `concurrent-change`, `conflict`     | the client                                |
  | none: any other exception, or a 503 | whoever watches the operation             |

- A refused input is logged as its members and codes:
  `PageSize: inclusive-between`. The messages of FluentValidation and .NET are
  left out, because they can quote the value, such as personal data. The
  message of an `InvalidValueError` is logged as well.
- A message of your own, or the name of a member, can quote the client. Its
  characters that nobody sees, line breaks among them, are logged as `�`, and
  it is cut after 500 characters.
- For an exception of your own, add an `IExceptionHandler` that answers with
  `problems.WriteProblem(httpContext, exception, problem)`. Do not add one that
  takes every exception: the middleware already answers those. Log it with
  `logger.LogFailedRequest(level, kind, reason)`, unless it is a 5xx, which the
  middleware logs.

### Repeating work that failed

`RetryAdvice.For(exception)` tells code that repeats work by itself, such as the
processing of an outbox, whether that can help. `AddErrorHandling` registers it,
and so does `services.AddRetryAdvice()` without an API.

| `Retry`            | Meaning                                          | Example                                         |
| ------------------ | ------------------------------------------------ | ----------------------------------------------- |
| `Later`            | the cause can pass, and nothing has taken effect | `TemporaryError`, a deadlock                    |
| `OnlyIfIdempotent` | the work may or may not have taken effect        | `TimeoutException`                              |
| `Never`            | it fails again until a person changes something  | the five classes of errors, `NotFoundException` |
| `Unknown`          | nobody knows: repeat it a few times at most      | any other exception                             |

- Limit the attempts for `Later` as well: a full disk is a failure that can
  pass, but not by itself.
- An adapter of another system throws `TemporaryError` when that system is not
  available and has done nothing.
- Add the exceptions of your libraries, or overrule the toolkit. The rule that was
  added last and knows the exception decides:

  ```csharp
  services.AddRetryRule(exception =>
      exception is HttpRequestException { HttpRequestError: HttpRequestError.ConnectionError } ? Retry.Later : Retry.Unknown);
  ```

- The API answers by the same advice, unless an `IExceptionHandler` takes the
  exception: `Later` is a 503 with `Retry-After`, and `OnlyIfIdempotent` a 503
  without it.

## Messages

`Command` and `Query` are the inputs of use cases, and `Event` something
that happened, which other parts of the system react to; a command and an
event are each a `Message`. An `EventSubscriber<TEvent>` handles the events of
its type; as a `MessageHandler` it takes any message, passes an event of its
type on, and throws `DesignError` for a message of another type.

```csharp
internal sealed class OrderPlacedHandler : EventSubscriber<OrderPlaced>
```

## Errors and value objects

Choose the class by what happened:

| Class                   | What happened                                                | Example                             |
| ----------------------- | ------------------------------------------------------------ | ----------------------------------- |
| `InvalidValueError`     | the value is never valid                                     | an empty id, an amount below zero   |
| `OperationRefusedError` | the operation is not allowed now                             | a product added to a placed order   |
| `CorruptedDataError`    | data that was read breaks a rule                             | a stored price without its currency |
| `ImpossibleStateError`  | this cannot happen while all code and data are correct       | prices of one order in PLN and EUR  |
| `DesignError`           | a mistake in the code for certain, whatever the data         | a state change that nothing applies |
| `TemporaryError`        | something is not available now, and nothing has taken effect | another system does not answer      |

- Can it happen when all code and all data are correct? Then the domain
  refuses: `InvalidValueError` or `OperationRefusedError`, which are both a
  `DomainError`. Otherwise something is wrong or not available, and it is one
  of the other classes.
- A `DomainError` has a message for the log and a code for the client. The code
  is a part of the API, so it stays when the type is renamed. An error that a
  scenario expects has a subclass:
  `public sealed class OutOfStock() : OperationRefusedError("The product is out of stock.", code: "out-of-stock");`.
- What an invalid value means depends on where it comes from. A value that the
  client sent is a 400. The same value in the database is a
  `CorruptedDataError`: a repository of `NoesisVision.TechToolkit.Persistence`
  turns every broken rule of the rows into one that names the aggregate. Where
  you read data yourself, in a query or from another system, call `ReadData.Of`
  after the data is read:

  ```csharp
  return ReadData.Of("Order", id, () => new OrderDetails(id, new ClientId(row.ClientId)));
  ```

  Without it, wrong stored data is answered as a mistake of the client.

- `ValueObject<T>`, in `NoesisVision.TechToolkit.Domain`, is a value object
  over one value, such as an id:

  ```csharp
  public readonly record struct OrderId(Guid Value) : ValueObject<Guid>
  {
      public override string ToString() => Value.ToString();
  }
  ```

  Commands, queries and events carry value objects, not the values they
  wrap.

- `TECH102` is the compiler error for a `ValueObject<T>` without a `ToString` of
  its own, because messages and logs would show `OrderId { Value = … }` and not
  the value. Leave the name of the type out; the text around it says what it
  is. Write a number or a date in the invariant culture.
- `TECH101` is the compiler error for a value object struct that no constructor
  has checked: `default`, `new OrderId()`, `ids.FirstOrDefault()`,
  `ids.Find(…)`. It is about each struct that has `[ValueObject]` or implements
  `ValueObject<T>`, and a constructor with parameters. Write `OrderId?` for a
  value that may be missing. `id == default` and the `id = default` of a
  `TryParse` stay allowed.
  - It does not see the items of `new OrderId[3]`, a field that nobody assigns,
    `await rows.FirstOrDefaultAsync()` or generic code, so an input still needs
    its validator.
  - It also runs in a project that has this package through another one, such
    as the BDD toolkit. Specs send `default` on purpose, to show that it is
    refused, so their project turns the rule off:
    `<NoWarn>$(NoWarn);TECH101</NoWarn>`.
- `ValueObjectJsonConverterFactory`, in `NoesisVision.TechToolkit.Json`,
  writes a value object as its value, `"6f1b…"` and not `{ "value": … }`, and
  reads it through its constructor that takes the value. The constructor
  checks the value, so a value it refuses never enters the application: its
  `InvalidValueError` becomes a `JsonException` with the error's message and the
  member's path, and `AddErrorHandling` answers it as a refused input. A value
  of the wrong type is reported under the same member. A value object can also
  be the key of a dictionary. A wrapped number is never read from text such as
  `"3"`, whatever the `NumberHandling` of the options.
- `ValueObjects.TryParse`, in `NoesisVision.TechToolkit.Domain`, reads a
  value object from text through the same constructor. Minimal APIs bind a
  value object from the route or the query string through a static
  `TryParse` of its own, not one of an interface, so each value object
  declares one:
  `public static bool TryParse(string? text, out OrderId id) => ValueObjects.TryParse<OrderId, Guid>(text, out id);`.
  A value it refuses is a 400 that names the parameter. Its message stays
  behind: `TryParse` can only answer false.
- `[StoredAs("PALLET")]` on the member of an enum is its name in the database.
  A renamed member keeps it, so the rows written before stay readable.
  `packing.ToStoredName()` gives the name and
  `"PALLET".FromStoredName<Packing>()` reads it, and throws
  `CorruptedDataError` for a name that no member has. Once one member has a
  stored name, each needs its own, or both throw `DesignError`. So do two
  members with one value. Map each enum in a row
  yourself: Dapper stores an enum as its number and ignores a type handler for it.

## Input validation

Every input that has rules has a FluentValidation validator, nested in the
input or beside it. Simple and complex rules are written the same way:

```csharp
public sealed record PlaceOrder(CustomerId CustomerId, ImmutableArray<OrderLine> Lines) : Command
{
    public sealed class Validator : AbstractValidator<PlaceOrder>
    {
        public Validator()
        {
            RuleFor(order => order.CustomerId).NotEmpty();
            RuleFor(order => order.Lines).NotEmpty();
            RuleForEach(order => order.Lines).NotNull().SetValidator(new OrderLine.Validator());
            RuleFor(order => order).Custom(InOneCurrency).When(order => !order.Lines.IsDefaultOrEmpty);
        }
    }
}
```

```csharp
builder.Services
    .AddValidators(modules)
    .DecorateUseCasesOutermostFirst(typeof(ValidatingUseCase<,>), typeof(TransactionalUseCase<,>));
```

- `ValidatingUseCase` runs every validator of the input before the use case,
  for every caller: an endpoint, a message, a test. It throws
  `InputValidationException` with the failures of all of them. Put it outside
  `TransactionalUseCase`, so that a refused input opens no connection.
- `AddValidators(modules)` registers every `IValidator<T>` of the assemblies
  as a singleton, also one nested in its input. A validator reads only the
  input: a rule that needs stored data is a rule of the domain, which throws
  an `OperationRefusedError`.
- Three places refuse a request. The format of one value is checked by its
  value object, when the JSON is read: 400 with `errors`. The input as a
  whole, such as a member left out or one currency for all lines, is checked
  by its validator: 400 with `errors`. The state of the domain, such as a
  cancelled order, is checked by the domain: 422 with `code`.
- `AddStrictJson` of the Api package refuses a member left out, also a list,
  before any validator runs. Without it, as for a message, such a member gets
  its default, and `NotEmpty()` refuses a value object left out. A list is an
  `ImmutableArray<T>`: one left out there is a default array, and a rule that
  reads it throws `InvalidOperationException`. A sender in C# passes `[]`.
- `System.Text.Json` lets a `null` item of a list through, so `RuleForEach`
  starts with `NotNull()`.
- `Rules.NoControlCharacters()` refuses text that PostgreSQL cannot store, and
  characters that nobody sees, such as a zero-width space.
- Give every list and every text a limit: without one, only the size of the
  request body bounds the work of a use case. `Rules.MaximumCount(200)` refuses
  a longer list with `maximum-count`. Put the rules of the items in its
  `DependentRules`, so that the items of a refused list are not checked:

  ```csharp
  RuleFor(command => command.Lines).MaximumCount(200).DependentRules(() =>
      RuleForEach(command => command.Lines).NotNull().SetValidator(new OrderLine.Validator()));
  ```

- With `AddErrorHandling`, `errors` names a member that a validator refuses as
  JSON does: `lines[1].sku`, not `Lines[1].Sku`. Only the naming policy of the
  JSON options is applied: a member renamed with `[JsonPropertyName]` keeps its
  C# name here. A member of the body that cannot be read has the name that the
  client sent.

## Entities

`Entity<TId>`, in `NoesisVision.TechToolkit.Domain`, is the base class of every
entity: the root of an aggregate and the entities inside it. It has the `Id`,
and two entities of the same type with the same id are equal, whatever their
state:

```csharp
public sealed class OrderLine(ProductId productId, int amount) : Entity<ProductId>(productId)
{
    public int Amount { get; private set; } = amount;
}
```

A root with state changes derives from `RootEntity<TId, TStateChange>`, which
is an `Entity<TId>` too. A root without them derives from `Entity<TId>`
directly.

## Root entities and state changes

`RootEntity<TId, TStateChange>`, in `NoesisVision.TechToolkit.Domain`, is the
base class of an aggregate or a root entity: an `Entity<TId>` that keeps in
`NewStateChanges` the state changes its behaviors made since it was created
or loaded. A behavior ends with the protected `Record`, which applies the
changes, keeps them and gives them back for the behavior to return.

`StateChange` is a change of the state of a root. The root declares all its
changes as one union that implements it. Each behavior returns the changes it
made, one case for each effect it has on the state:

```csharp
public sealed partial class Order(OrderId id) : RootEntity<OrderId, Order.StateChanged>(id)
{
    public readonly union StateChanged(Created, ProductAdded, PriceAgreementSet, Placed) : StateChange;

    public sealed record Placed(Instant PlacedOn);

    public IReadOnlyList<StateChanged> Place(Instant now)
    {
        if (IsPlaced)
            return [];

        return Record(new Placed(now));
    }

    protected override void Apply(StateChanged stateChange)
    {
        switch (stateChange)
        {
            case Placed placed: PlacedOn = placed.PlacedOn; break;
            // one case for each state change
            default: throw new DesignError($"{stateChange} is not applied to an order.");
        }
    }
}
```

`Apply` is the only place that changes the state. It only sets what the
change describes: the behavior checks the rules, and chooses new ids and
times, before it records. So the same changes always give the same state, and
the protected `Replay` restores a root from them, for example in a test:

```csharp
public static Order RestoreFrom(OrderId id, IEnumerable<StateChanged> stateChanges)
{
    var order = new Order(id);
    order.Replay(stateChanges);
    return order;
}
```

The compiler does not check that a `switch` statement covers every case of a
union, hence the `default`. `Instant` is a point in time, of NodaTime.

This is not event sourcing: the changes need not be stored.
`StateChangeRepository`, in `NoesisVision.TechToolkit.Persistence`, saves the
state of the root as rows, and only when the root has new state changes.

A case holds only what its behavior changed. A behavior that changes
nothing, such as placing an order placed before, returns no changes. A
refusal is never a state change: the behavior throws `OperationRefusedError`
and changes nothing.

## Decorators of use cases

```csharp
builder.Services
    .AddBehaviorsOf(typeof(WholesaleOrderingService))
    .DecorateUseCasesOutermostFirst(typeof(TransactionalUseCase<,>));
```

`DecorateUseCasesOutermostFirst` wraps every registered use case in the
given decorators, the first one outermost. A decorator is an open generic
class of `TInput` and `TOutput` that implements
`UseCaseDecorator<TInput, TOutput>` and takes the use case it wraps in its
constructor.

It does not matter whether `AddBehaviorsOf` comes before or after it. Each
module can add its own use cases and decorators: every decorator wraps the use
cases of all modules, and one that several modules add runs once. Decorators of
a later call run inside those of an earlier one. The same holds for the
decorators of command and query handlers and of event subscribers.

The toolkit decorates only what it registered itself. A handler or a use case
registered by hand, such as `services.AddScoped<QueryHandler<GetOrder, Order>, GetOrderHandler>()`,
gets no decorators:

- `VerifyUseCases` and `VerifyCommandHandlers` name it;
- the application does not start with such an event subscriber or query handler,
  once event subscribers or query handlers have decorators.

To replace a decorated handler in a test, fake what it depends on.

A decorator skips the messages that its type constraints exclude, and cannot be
`IDisposable`: nobody would dispose of it.

## Event subscribers

```csharp
builder.Services
    .AddEventSubscribers(typeof(Program).Assembly)
    .DecorateEventSubscribersOutermostFirst(typeof(TransactionalEventSubscriber<>));
```

`AddEventSubscribers` registers every class of the assemblies that implements
`EventSubscriber<TEvent>`, scoped. An event may have several subscribers, or
none: `GetServices<EventSubscriber<OrderPlaced>>()` gives them all, each one
decorated on its own. The toolkit does not publish events; the application calls
the subscribers.

## Command and query handlers

A use case is the model of this toolkit: write a new behavior as one. The
handlers are for an application that already has a class for each command and
query. They do the same work with other names, and a command takes one of the
two, not both:

| Use case                                    | Command handler                                                 | Query handler                         |
| ------------------------------------------- | --------------------------------------------------------------- | ------------------------------------- |
| `UseCase<TInput, TOutput>`                  | `CommandHandler<TCommand>`, `CommandHandler<TCommand, TResult>` | `QueryHandler<TQuery, TResult>`       |
| `AddBehaviorsOf(service)`                   | `AddCommandHandlers(assemblies)`                                | `AddQueryHandlers(assemblies)`        |
| `DecorateUseCasesOutermostFirst`            | `DecorateCommandHandlersOutermostFirst`                         | `DecorateQueryHandlersOutermostFirst` |
| `ValidatingUseCase`, `TransactionalUseCase` | `ValidatingCommandHandler`, `TransactionalCommandHandler`       | a decorator of your own               |
| `app.VerifyUseCases()`                      | `app.VerifyCommandHandlers(assemblies)`                         |                                       |
| `CreatedAtRoute`                            | `CreatedAtRoute`, and `NoContent`, which answers 204            |                                       |

```csharp
builder.Services
    .AddCommandHandlers(typeof(Program).Assembly)
    .DecorateCommandHandlersOutermostFirst(typeof(Logged<>), typeof(Logged<,>));
```

The registration takes every class of the assemblies that implements a handler,
scoped; two handlers of one command or query throw `InvalidOperationException`.
A command with a result and one without have an interface each, so a concern
lists one decorator class for each. `VerifyCommandHandlers` resolves the handler
of every command at startup and names those without one.

## Cancellation

`CancellationProvider` gives the cancellation token of the current DI scope, so
that no code passes a token on. `builder.AddRequestCancellation()` registers it
and `app.UseRequestCancellation()` cancels it when the client disconnects. Call
it after `UseRequestTimeouts()`, so that a timeout cancels it too. It is
also cancelled when the host stops, after `Cancellation:ShutdownGracePeriod`.
Outside a web application, call `services.AddScopeCancellation()` and bind a
token with `ScopeCancellation.CancelWhen(token)`.

## Time

`Clock` tells the time: `clock.Now()` is an `Instant` of NodaTime. A behavior
takes a `Clock`, and a spec replaces it with a clock it sets. `SystemClock`
tells the time of the system in microseconds. PostgreSQL keeps no more, so an
instant comes back from the database as it was saved.

```csharp
services.AddSingleton<Clock, SystemClock>();
```

## Configuration

`builder.AddConfiguration()` adds secret files, one per key, from `/run/secrets`
or the directory that `SecretsDirectory` names, which may be relative to the
content root; environment variables and the command line override them. The file name is the key: `ConnectionStrings__Database`
is `ConnectionStrings:Database`. A `SecretsDirectory` that does not exist stops
the startup; a missing `/run/secrets` does not.

`services.AddValidatedOptions<TOptions>(section)` binds options that stop the
startup when invalid, and
`await app.ValidateConfiguration()` reports all their failures at once.

- Secrets are read once, at startup. After you change one, restart the
  application.
- Bind a secret to a `string`. When a value cannot be converted to another type,
  .NET puts the value into the error message, and so into the logs.

## Persistence

`NoesisVision.TechToolkit.Persistence`, a package of its own, so that the
use cases alone need no Dapper or Npgsql: a unit of work bound to a
DI scope, Dapper repositories of root entities with optimistic locking on
PostgreSQL, SQL written in C# that the compiler checks, and the decorators `TransactionalUseCase`,
`TransactionalCommandHandler` and `TransactionalEventSubscriber`. See
`src/NoesisVision.TechToolkit.Persistence/README.md`. Its tests
run PostgreSQL in a container and need Docker.

## HTTP API

`NoesisVision.TechToolkit.Api`, a package of its own, so that the use cases
alone need no Asp.Versioning: versions of each endpoint, OpenAPI documents of
the current and the deprecated versions, strict JSON, and NodaTime in both. See
`src/NoesisVision.TechToolkit.Api/README.md`.

## In the Noesis repository

```bash
dotnet test toolkits/dotnet/tech/NoesisVision.TechToolkit.slnx
```

Noesis develops both toolkits: `bun run dev:toolkits-dotnet`, from the
repository's root, runs it on `toolkits/dotnet`, whose `.noesis/settings.json`
scans `NoesisVision.Toolkits.slnx`, both toolkits with their tests. It leaves
out the namespaces `*.Tests.*`, whose sample domains are no part of the
toolkits. Every class, struct, interface and enum of the toolkits carries an
attribute of `NoesisVision.Annotations`, so that the scan finds it: a new type
takes one too.
