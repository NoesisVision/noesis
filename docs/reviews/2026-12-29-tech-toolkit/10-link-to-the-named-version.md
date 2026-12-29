# 10. Link a created resource to its named version, with its value object

**Component:** `CreatedAtRoute`, `CreatedResource`. **Kind:** simpler use and one trap less. **Breaking:** no.

Applied on `main`. "Today" below means the code before it. The same change gives each value object over one value
[its own `ToString`](#text-of-value-objects).

## What is wrong today

An endpoint that creates something must repeat the version of the endpoint that it links to:

```csharp
createOrder.CreatedAtRoute(
    command,
    OrderRoute,
    created => new { orderId = created.OrderId.Value, version = "1" }));
```

Without `version = "1"`, the link takes the version of the request. The POST of version 2 then links to version 2 of the GET, which
may not exist. The README of the Api package warns of it, while the documentation of `CreatedAtRoute` says "The version segment
of a versioned route comes from the current request", which sounds as if nothing had to be done.

The README also shows `placed => new { orderId = placed.OrderId }`. When `OrderId` is a value object, this fails after the use case has
committed:

- With the route `/{orderId:guid}`, the client gets 500 although the order is placed.
- Without the constraint, it gets 201 and the location `/orders/OrderId%20%7B%20Value%20%3D%20…`.

The example application avoids it with `.Value`.

## Proposal

A route name belongs to one endpoint, and `VersionedEndpoints` already writes the version of each endpoint into its metadata
(`FixedRouteValue`, read by the BDD toolkit). `CreatedResource` reads it too:

```csharp
var services = httpContext.RequestServices;
var values = new RouteValueDictionary(
    new RouteValueDictionary(_routeValues).Select(value => KeyValuePair.Create(value.Key, ValueObjects.ValueOf(value.Value))));
foreach (var fixedValue in services.GetRequiredService<IEndpointAddressScheme<string>>()
             .FindEndpoints(_routeName)
             .SelectMany(endpoint => endpoint.Metadata.GetOrderedMetadata<FixedRouteValue>()))
    values.TryAdd(fixedValue.Parameter, fixedValue.Value);

var path = services.GetRequiredService<LinkGenerator>().GetPathByName(httpContext, _routeName, values);
```

The caller names only what is not fixed:

```csharp
createOrder.CreatedAtRoute(command, OrderRoute, created => new { orderId = created.OrderId })
```

`ValueObjects.ValueOf` returns the wrapped value of a value object, and anything else as it is:

```csharp
internal static object? ValueOf(object? value) => value is ValueObject valueObject ? valueObject.Value : value;
```

It needs no reflection, because `ValueObject<T>` now extends an interface without a type parameter. A value object implements nothing more
than before:

```csharp
public interface ValueObject<T> : ValueObject
{
    new T Value { get; init; }

    object? ValueObject.Value => Value;
}

public interface ValueObject
{
    object? Value { get; }
}
```

`NotFoundException` uses it too. `new NotFoundException("Order", id)` now says `Order '6f1b…' was not found.` instead of
`Order 'OrderId { Value = 6f1b… }' was not found.`

A version among the route values still wins, so existing code keeps its links. `IEndpointAddressScheme<string>` is the
service that `LinkGenerator` itself uses to find an endpoint by its name.

`ConcurrentChangeException` had the same text. `TrackingRepository` now passes `IdParameter(tracked.Id)` to it, the plain id that
it already gives to Dapper.

## Text of value objects

The generated `ToString` of a record writes `OrderId { Value = 6f1b… }`. The example application had three forms: this one (`OrderId`,
`OrderNoteId`, `TaxId`), the value after a label (`Client: 6f1b…`, `Product: 6f1b…`) and the value with its unit (`Percentage`, `10%`). Now each value object over one
value writes the value without a label, in the invariant culture. `Percentage` keeps its unit. A label belongs to the text around it, so
`ProductUnit` writes `Box of product 6f1b…`. `Actor`, `ManualProcess` and `Jsonb` of the toolkits follow the same rule, and the README of
the toolkit states it.

`ValueOf` stays. A link needs the value itself, `10` and not `10%`. And nothing checks yet that a value object overrides `ToString`: without
`ValueOf`, a missing one would again answer 500 after the commit.

## Rejected on the way

Let `ValueObject<T>` implement `IFormattable`. This needs no code in `CreatedResource`, and logs would show the value too. But `$"{id}"`
would then differ from `id.ToString()`, which a record writes as `OrderId { Value = … }`. That is a surprise I would not add.

## Verified

- `The_current_version_reports_no_deprecation_and_links_to_the_version_it_names` posts to version 2 and gets a link to version 1,
  now without `version` in the route values.
- New test: `A_route_that_does_not_exist_is_a_design_error_that_names_it`. This error had no test.
- New test: `A_value_object_is_its_value_in_the_location`. It fails on the current code.
- Both endpoints of the example application use the shorter form, and its specs pass.
