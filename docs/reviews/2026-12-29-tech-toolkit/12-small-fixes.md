# 12. Small fixes

**Component:** NodaTime mapping, Api package, configuration, verification, cancellation. **Kind:** bug fixes.
**Breaking:** the OpenAPI schemas of generic types get other names, and enum values in a form are checked.

These components keep their design. Each point is a mistake that a test reproduces, unless it says otherwise.

## 1. A NodaTime parameter without a value has no type

`where @From is null or placed_on >= @From` works with an `Instant` and fails with a null `Instant?`:
`42P18: could not determine data type of parameter $1`. Dapper does not ask a `SqlMapper.TypeHandler<T>` about null, so the handler
must implement the interface below it. One class now serves all six types:

```csharp
private static void Map<T>(NpgsqlDbType type) => SqlMapper.AddTypeHandler(typeof(T), new NpgsqlValue<T>(type));

private sealed class NpgsqlValue<T>(NpgsqlDbType type) : SqlMapper.ITypeHandler
{
    public void SetValue(IDbDataParameter parameter, object value)
    {
        ((NpgsqlParameter)parameter).NpgsqlDbType = type;
        parameter.Value = value;
    }

    public object? Parse(Type destinationType, object value) =>
        value is Period period && typeof(T) == typeof(Duration) ? period.ToDuration() : (T)value;
}
```

`MapNodaTime` calls `Map<Instant>(NpgsqlDbType.TimestampTz)`, `Map<LocalDate>(NpgsqlDbType.Date)` and so on.

## 2. Two generic types share one schema in OpenAPI

`Page<Sales.Order>` and `Page<Billing.Order>` both become `PageOfOrder`, so one of the two endpoints is described with the rows of the
other. The name now contains the full names of the arguments: `PageOfSales.Order`, `PageOfBilling.Order`. In `SchemaIds`:

```csharp
private static string NameOf(Type type)
{
    if (type.IsArray)
        return $"{NameOf(type.GetElementType()!)}Array";

    var name = PrefixOf(type) + type.Name.Split('`')[0];
    return type.IsGenericType ? $"{name}Of{string.Join("And", type.GetGenericArguments().Select(NameOf))}" : name;
}
```

Schemas of generic types get longer names. Regenerate clients that use them.

An anonymous type is now described where it is used, without a name. My prototype named it after the types of its members, but then
`new { Id = 1 }` and `new { Count = 1 }` still shared one schema.

## 3. Strict enum parameters

- **A list in one header is refused.** `X-Delivery: Standard, Express` for a `Delivery[]` is a 400, although ASP.NET binds it. Read it
  with `Headers.GetCommaSeparatedValues`.
- **An enum in a form is not checked.** `[FromForm] Delivery` accepts `1` and `Standard,Express`. `StrictParameters` gets the
  source `Form`.

```csharp
Source.Header when parameter.Type.IsArray => http.Request.Headers.GetCommaSeparatedValues(parameter.Key),
Source.Header => http.Request.Headers[parameter.Key],
Source.Form => http.Request.HasFormContentType ? http.Request.Form[parameter.Key] : StringValues.Empty,
```

- **`[JsonStringEnumMemberName("small-box")]` is written but not read.** A response has `small-box`, a request with it is a 400, and the
  schema says `SmallBox`. The converter and the schema now take the names from one place:

```csharp
public static IEnumerable<string> InJson(Type type) => Enum.GetNames(type).Select(member => InJson(type, member));

private static string InJson(Type type, string member) =>
    type.GetField(member)!.GetCustomAttribute<JsonStringEnumMemberNameAttribute>()?.Name ?? member;
```

ASP.NET does not read such a name from a route, a query string, a header or a form. An endpoint with such a parameter is refused with
`DesignError`. My first version refused the enum everywhere, and the reviewer showed that this breaks responses that work today.

An enum inside an object bound from a form is still read as ASP.NET reads it. The README says it.

`StrictParameters` finds out again where ASP.NET reads each parameter from, in about 100 lines, and both mistakes come from that. A
check of the bound value with `Enum.IsDefined` would need about 25 lines, but would accept `1`. The README promises a 400 for a
number, so I kept the longer code. If that promise does not matter to you, take the shorter check.

## 4. Api versions

- **`/stock` and `/stock/` report their versions separately**, although they serve one path. The versions are now kept by the route
  without the last slash.
- **The date of a deprecation depends on the culture of the server.** With `th-TH`, the document says "Deprecated since 2569-12-01". The
  format `O` does not depend on it: `$"Deprecated since {retirement.Deprecated:O}."` I checked this in a separate program, because
  the tests run in the invariant culture. It has no test.
- Two `MapGroup("/stock")` objects are two endpoints for the version headers. This stays, and the README says it.

## 5. Secret files

- **A relative `SecretsDirectory` always fails.** It is looked up in the current directory, and when it exists there, the file provider
  throws "The path must be absolute". It now starts at the content root.
- **An empty value is refused**, as before. A path relative to the content root would otherwise turn it into the content root itself.
- **`AddEnvironmentVariables("SHOP_")` before `AddConfiguration()` puts secret files above the environment variables**, against the
  documentation. The files now go below the source without a prefix.

```csharp
var directory = Path.GetFullPath(configured ?? DockerSecretsDirectory, builder.Environment.ContentRootPath);
…
sources.Last(source => source is EnvironmentVariablesConfigurationSource { Prefix: null or "" })
```

## 6. `VerifyUseCases` does not look into `[AsParameters]`

An endpoint whose parameters object asks for a missing use case passes the verification and answers 500.

```csharp
private static IEnumerable<Type> TypesOf(ParameterInfo parameter) => parameter.IsDefined(typeof(AsParametersAttribute))
    ? parameter.ParameterType.GetProperties().Select(property => property.PropertyType)
    : [parameter.ParameterType];
```

## 7. Request timeouts need the right order

`UseRequestCancellation` before `UseRequestTimeouts` takes the token before the timeout replaces it, so the work goes on. The reviewer
measured an answer after 3 s with a timeout of 300 ms. The other order works. The documentation says it now, and
`Work_is_cancelled_by_a_request_timeout_that_is_set_before` keeps it.

## 8. Two enum members with one value

`[StoredAs]` on two members that have the same number throws an `ArgumentException` about a duplicate key.
`StoredNames` now throws a `DesignError` that names the member, as it does for two members with one stored name.

## Checked and left as it is

- **Validation messages in the log.** `InclusiveBetween` logs "You entered 123456", and the README says that messages can quote the
  client. If inputs hold personal data, log only the member and the code of the error. That is your decision.
- **A read at `RepeatableRead` outside a unit of work** logs "has been rolled back". This is noise, not a mistake, and appears only
  with that isolation level.
- **Value objects and enums in rows.** I looked for a way to write rows without `.Value` and `ToStoredName()`. The reviewer tried type
  handlers of Dapper: a single value object works, but an array of them throws `InvalidCastException`, and arrays are how child rows
  are written. Dapper ignores a handler for an enum. Keep plain rows.

## Verified

Each point has a test that fails on `main` at `8bbf82a7`, except the date in point 4 and the documentation in point 7. The suites of all packages and the specs of the example
application pass.
