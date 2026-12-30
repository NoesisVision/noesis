# HTTP API

What an ASP.NET Core application needs to expose its use cases over HTTP. It targets .NET 10
and .NET 11 and builds on `NoesisVision.TechToolkit`, which holds the endpoints themselves and the error handling.

- **API versions** (`NoesisVision.TechToolkit.Api.Endpoints`), one set for each endpoint, with the deprecation and
  sunset of the older ones.
- **OpenAPI** (`NoesisVision.TechToolkit.Api.Endpoints`), one document of the current versions and one of the
  deprecated ones.
- **Strict JSON** (`NoesisVision.TechToolkit.Api.Endpoints`) of requests.
- **NodaTime** (`NoesisVision.TechToolkit.Api.Endpoints`) in JSON and in the OpenAPI documents.

Take the parts you need. OpenAPI needs the API versions. Input validation is in `NoesisVision.TechToolkit`.

## Register

```csharp
builder.AddErrorHandling(problemTypePrefix: "urn:shop:problems:");
builder.AddRequestCancellation();
builder.AddStrictJson();
builder.AddNodaTimeJson(); // optional
builder.AddApiVersions();
builder.AddOpenApiDocuments("Shop API", (name, configure) => builder.Services.AddOpenApi(name, configure));

builder.Services
    .AddBehaviorsOf(typeof(OrderingService))
    .AddValidators(modules)
    .DecorateUseCasesOutermostFirst(typeof(ValidatingUseCase<,>));

var app = builder.Build();
app.UseErrorHandling();
app.UseRequestCancellation();
app.UseApiVersions();

app.MapGroup("/api/orders").MapPost<PlaceOrder, OrderPlaced>(1, "/");

if (app.Environment.IsDevelopment())
    app.MapOpenApi(OpenApiDocuments.Route);
```

The application makes the call `AddOpenApi(...)` itself. A source generator reads the XML comments of the project that
makes the call, so inside this package it would find none of yours. The
application references the package `Microsoft.AspNetCore.OpenApi` itself: through this package alone, its generator
fails the build with CS9137. For descriptions from the XML comments, the application also sets
`GenerateDocumentationFile`.

## API versions

A version belongs to one endpoint, not to the whole API. Adding `v2` to one endpoint changes no other: a client calls
`POST /api/orders/v2` and `GET /api/clients/{clientId}/v1` side by side.

```csharp
var orders = app.MapGroup("/api/orders");
orders.MapPost(1, "/", (PlaceOrderV1 request, …) => …, deprecated: new DateOnly(2026, 12, 1), sunset: new DateOnly(2027, 6, 30));
orders.MapPost(2, "/", (PlaceOrder command, …) => …);
orders.MapPost<CancelOrder, OrderCancelled>(1, "/{orderId:guid}/cancellation");
orders.MapGet(1, "/{orderId:guid}", …).WithName("GetOrder");
```

- The version is the last segment of the route: `MapPost(2, "/", …)` above serves `POST /api/orders/v2`. At the end of
  the path it qualifies the operation, not the API: `/api/v2/orders` would read as a second version of the whole API,
  and a query string or a header could not give two current versions of one endpoint two paths in one OpenAPI
  document.
- A version that the endpoint does not have is a 404. There is no default version: a client names the one it was
  written against.
- When a version changes the contract, map the new version beside the old one, usually with an input of its own, and
  give the old one the day it is deprecated and the day it is removed.
- Every response reports the versions of its endpoint in `api-supported-versions` and `api-deprecated-versions`. A
  deprecated version also has `Deprecation` (RFC 9745) and `Sunset` (RFC 8594). `UseApiVersions` keeps these headers on
  a problem that an exception handler writes. Map all versions of an endpoint through one `MapGroup` object: two
  groups with one prefix are two endpoints to these headers.
- `CreatedAtRoute` links to the version that has the name: with `placed => new { orderId = placed.OrderId }`, version 2 of
  the POST links to the GET that is named `GetOrder`, also when that is version 1.

## OpenAPI

- `/openapi/current.json` lists every version of every endpoint that is not deprecated, so a client sees the whole API
  as it is today in one document.
- `/openapi/deprecated.json` lists the deprecated versions, each with the day it was deprecated and the day it is
  removed.
- A schema is named after its type with the namespace, such as `Shop.Ordering.PlaceOrder`, so that two types of one
  name in two modules have a schema each. A generic type has the full names of its arguments too:
  `Shop.PageOfShop.Ordering.Order`. An anonymous type is described where it is used.
- A value object is described as the value it wraps: one over `double` is a `number`, one over an enum is the names of its
  members.

## Strict JSON

`AddStrictJson` writes a value object as its value, and the OpenAPI documents describe it so. It refuses with 400 and
`errors` by member, before any code of the application runs:

- a number sent as a string: `"quantity": "2"`, and the schema says `integer`;
- a value that its value object refuses, with the code of its `InvalidValueError`; the message goes to the log;
- a number, a name of no member, or a list of names such as `"Box, Pallet"`, for an enum, which is written as the
  name of its member and read from the name of one member, in any case; the schema lists the names. `[JsonStringEnumMemberName("small-box")]`
  gives a member another name, for reading, writing and the schema. The schema of a list or a dictionary refers to the
  schema of its value objects and enums;
- a member of the constructor that the body leaves out, of a class and of a struct with one public constructor:
  `"required"` under each member. When many are left out, `System.Text.Json` names only the first of them, about 60
  characters of names;
- a member that the type does not have: `"unknown"`. To let them through for one type, give it
  `[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Skip)]`. The schema does not say that such a member is
  refused, because a type can also be a response, which has to stay open for new members;
- a member sent twice, also in another case, and a key of a dictionary sent twice: `"duplicate"`;
- `null` for a member that is not nullable.

A `null` item of a list still gets through, because `System.Text.Json` does not read the nullability of list items: a
validator refuses it.

## NodaTime

`AddNodaTimeJson` reads and writes the types of NodaTime as text, and describes them in the OpenAPI documents:

| Type             | JSON                          | Schema `format`   |
| ---------------- | ----------------------------- | ----------------- |
| `Instant`        | `"2026-03-31T12:15:30Z"`      | `date-time`       |
| `OffsetDateTime` | `"2026-03-31T14:15:30+02:00"` | `date-time`       |
| `LocalDateTime`  | `"2026-03-31T12:15:30"`       | `date-time-local` |
| `LocalDate`      | `"2026-03-31"`                | `date`            |
| `LocalTime`      | `"12:15:30"`                  | `time-local`      |
| `Period`         | `"P1M3D"`                     | `duration`        |
| `Duration`       | `"30:15:00"`                  | none              |

- A value object that wraps one of them is described the same way.
- Another text, such as an `Instant` without `Z`, is a 400 that names the member.
- A `Period` is written in ISO 8601, which normalizes it: 24 hours are written as `"P1D"`. For an exact length of time,
  use a `Duration`.
- The other types of NodaTime, such as `ZonedDateTime` and `Interval`, are read and written too, but their schema says
  nothing about their form.
- A parameter of a route or a query string is not JSON. NodaTime has no `TryParse` that minimal APIs could call, so take
  such a parameter as a type of your own with a static `TryParse`.

## Strict parameters

An endpoint mapped with a version reads its parameters as strictly as its body:

- An enum in the route, the query string, a header or a form is read from the exact name of one member. A number, also of a
  member, a name in another case, a name of no member, a list of names such as `Box,Pallet` and a parameter given
  twice are a 400 with `errors` that names the first such parameter. The body is read in any case.
  An enum inside an object that is bound from a form is read as ASP.NET reads it.
- ASP.NET does not read the name of a `[JsonStringEnumMemberName]` from a parameter, so an enum with such a name is refused
  as a parameter with a `DesignError`.
- A value object is read through its own `TryParse`, which calls `ValueObjects.TryParse`: a value it refuses is a 400
  that names the parameter.
- A parameter left out is a 400 with `"required"`.
