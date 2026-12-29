# Review: ecommerce-dotnet and the .NET toolkits

Commit `bede3413`, 2026-12-28. Scope: `examples/ecommerce-dotnet`, `toolkits/dotnet/tech`, `toolkits/dotnet/bdd`.

**Verdict: fix first.** The structure is sound (see [What holds](#6-what-holds)), but the toolkits accept input
they promise to refuse, hide the cause of a failing spec, and let wiring mistakes start cleanly.

**Scope, as the owner set it after the first report:** coding style and the base mechanisms of the BDD and tech
toolkits. Problems of the example's domain logic (wrong prices, rounding, unreached code) are in
[2026-12-28-ecommerce-dotnet-domain-problems.md](2026-12-28-ecommerce-dotnet-domain-problems.md) and are fixed
in another session. Sections keep their numbers, so 1.1, 1.2 and 4.4 are missing here.

## How this was produced

Four reviewers worked in parallel, each in its own worktree: readability, performance, security, corner-case
bugs. Each used static analysis, throwaway tests against the real app on PostgreSQL, and throwaway code changes.
The lead then checked every finding. The mark after each title says how:

- **re-run**: the lead reproduced it in a separate worktree.
- **read**: the lead confirmed it in the source, and the reviewer's raw output supports it.

Paths are relative to the repository root. `Sales/` means `examples/ecommerce-dotnet/Sales/Sales/`,
`tech/` means `toolkits/dotnet/tech/src/`, `bdd/` means `toolkits/dotnet/bdd/src/NoesisVision.BddToolkit/`.

## Fix queue

One item at a time: fixed, accepted by the owner, committed, then the next.

| Item | What                                                                             | Status           |
| ---- | -------------------------------------------------------------------------------- | ---------------- |
| 1.3  | A list of enum names is accepted for one enum                                    | done, `ed3fc5ff` |
| 1.4  | Instants lose their last digit in the database                                   | done, `5d6dc1c4` |
| 1.5  | `"required"` errors depend on the server's language (the list stays cut)         | done, `c80ff3c4` |
| 1.6  | A `Then` written as a lambda asserts nothing                                     | done, `7ad04956` |
| 2.2  | Unbounded input meets a quadratic path                                           | done, `7e4876b4` |
| 2.3  | "Strict" JSON accepts unknown and duplicate members (decision: refuse both)      | done, `769b2f09` |
| 2.4  | A C# value becomes a SQL literal without a sign                                  | done, `be6f9a66` |
| 2.5  | Smaller security items                                                           | done, `5cc6ef22` |
| 3.1  | The connection is held across external calls (fast path for read committed only) | done, `04f81836` |
| 3.2  | Smaller performance items                                                        | done, `142a3255` |
| 4.1  | Wiring mistakes pass `VerifyUseCases`                                            | done, `5355e624` |
| 4.2  | A red spec does not say why                                                      | done, `a5318800` |
| 4.5  | Smaller readability items                                                        | done, `b100278c` |
| D9   | Analyzer: `default` of a value object struct                                     | done, `f9dc43fb` |
| D10  | `toolkits/dotnet/nuget.config` with `<clear/>` and source mapping                | done, `d213b654` |
| 4.3  | One state change is written twice                                                | done             |

---

## 1. Wrong results

### 1.3 A list of enum names is accepted for one enum (re-run)

`Enum.Parse` reads `"A, B"` as `A | B`, also for an enum without `[Flags]`.
[StrictParameters.cs:70](../../toolkits/dotnet/tech/src/NoesisVision.TechToolkit.Api/Endpoints/StrictParameters.cs#L70)
only refuses text that starts with a digit or a sign, and
[DI.Json.cs:33](../../toolkits/dotnet/tech/src/NoesisVision.TechToolkit.Api/Endpoints/DI.Json.cs#L33) uses
`JsonStringEnumConverter`, which does the same in the body.

```
GET quick-quotes …&currency=PLN,EUR              → 200, priced in EUR
GET quick-quotes …&currency=PLN&currency=EUR     → 200, priced in EUR
POST items  "unit": "Unit, Pallet"               → 200, a Pallet is stored
GET quick-quotes …&unit=Box,Pallet               → 500 (value 3, no member)
```

The README promises "a name of no member … a 400". Fix: accept exactly one member name.

```csharp
// StrictParameters — before
.Any(IsNumber)
// after (EnumParameter carries the enum type; the query stays case-sensitive, as documented)
.Any(text => text is not null && !Enum.IsDefined(parameter.EnumType, text))
```

For the body, replace `JsonStringEnumConverter` with a converter that looks the text up in a dictionary of member
names (ignoring case, as documented) and throws `JsonException` otherwise.

**Fixed in `ed3fc5ff`.** An enum is now read from the name of exactly one member.

- Route, query string, header: `StrictParameters.RequireMemberNamesForEnums` compares the text with the member
  names (`Enum.IsDefined`), so a number, a list, padding spaces and a parameter given twice are a 400.
- Body: `EnumMemberJsonConverterFactory` checks the text against the member names, in any case, and then lets
  `JsonStringEnumConverter` read it. A custom converter has no schema of its own, so `AddStrictJson` also adds
  `EnumSchemas`, which lists the names in every OpenAPI document, as before.
- Tests: `StrictJsonTests` (lists, padding, repeated parameter, enum arrays, nullable enum), `OpenApiTests`
  (enum schema), one case in the example's `InputValidationAtApiLevel`.

### 1.4 Instants lose their last digit in the database (re-run)

[SystemClock.cs:9](../../examples/ecommerce-dotnet/Sales/Sales/Time/SystemClock.cs#L9) returns 100 ns ticks;
`timestamptz` keeps microseconds. The first answer and the event carry `…00.1234564Z`; every later read says
`…00.123456Z`. Prices confirmed at such an instant are refused when placed exactly at their expiry, because the
stored expiry is 0.4 µs earlier.

```csharp
public Instant Now()
{
    var now = NodaTime.SystemClock.Instance.GetCurrentInstant();
    return Instant.FromUnixTimeTicks(now.ToUnixTimeTicks() / 10 * 10);   // what PostgreSQL can keep
}
```

**Fixed in `5d6dc1c4`.** `Clock` and `SystemClock` moved from the example to the toolkit
(`NoesisVision.TechToolkit.Time`), as the owner decided. `SystemClock.Now()` cuts the time to microseconds. The
example registers the toolkit's clock and has none of its own. `NodaTimeTests` sends 20 readings of the clock
through PostgreSQL and expects each back unchanged; it is red without the cut. The core package now depends on
NodaTime.

### 1.5 `"required"` errors depend on the server's language (re-run for the culture case)

[BadRequestExceptionHandler.cs:67](../../toolkits/dotnet/tech/src/NoesisVision.TechToolkit/Errors/BadRequestExceptionHandler.cs#L67)
parses the English message of `JsonException` with `", "` as separator. System.Text.Json joins the names with the
list separator of `CurrentUICulture` and stops after about 60 characters.

- Under `pl-PL` (separator `;`), `{}` for a command with two or more required members answers
  `errors: {"": ["unreadable"]}`.
- A record with 7 required members reports 3.

Short fix: accept any separator (`'(?<member>[^']+)'[^']*`). Complete fix: find the missing members without the
message, with a `JsonTypeInfo` modifier that records which constructor parameters were read.

**Fixed in `c80ff3c4`.** The names are read with any separator between them, so the culture no longer matters.
The list stays cut after about 60 characters of names, and the README says so. A complete list was built and dropped:

- Keeping the body to compare it with the contract (`EnableBuffering`) works, but every valid request pays for it, and
  a body over 30 KB goes through a temporary file. A missing member is a bug of the client's code, which the first
  names show well enough.
- Tracking the assigned members through `JsonTypeInfo` skips constructors, loses default values and misses structs.

### 1.6 A `Then` written as a lambda asserts nothing (re-run)

`Then(string, Action)` and `Then(string, Func<Task>)`
([RuleOnSubject.ThenStage.cs:31-52](../../toolkits/dotnet/bdd/src/NoesisVision.BddToolkit/RuleOnSubject/RuleOnSubject.ThenStage.cs#L31),
[WhenStage.cs:24-31](../../toolkits/dotnet/bdd/src/NoesisVision.BddToolkit/RuleOnSubject/RuleOnSubject.WhenStage.cs#L24))
take a lambda whose `bool` result is dropped. This scenario passes although every condition is false:

```csharp
.Then("the order is placed at 23:00", () => stateChanges.Are(new Order.Placed(Today + Duration.FromHours(23))))
.And("the order is not placed", () => Task.FromResult(!_order.WasPlaced()))
```

No analyzer reports it. Fix: add overloads that C# prefers for a lambda with a value.

```csharp
[Step(StepKind.Then)]
public ThenStage Then(string text, Func<bool> holds, [CallerArgumentExpression(nameof(holds))] string condition = "")
{ _run.Check("Then", text, holds(), condition); return this; }     // and Func<Task<bool>>; the same for And
```

**Fixed in `7ad04956`.** `Then` and `And` on a subject have overloads for `Func<bool>` and `Func<Task<bool>>`. A
false result fails the step with the text of the condition, and an exception in the lambda fails it as before. A lambda
with any other result, such as `() => _order.Place(Today)`, still only has to succeed.

Still open: a lambda that returns a `ValueTask` or `ValueTask<bool>` without `async` binds to `Action`, so it is neither
awaited nor checked. `async () => await …` is checked.

---

## 2. Security

### 2.1 No caller identity (read)

[Program.cs:23-34](../../examples/ecommerce-dotnet/Startup/Program.cs#L23) has no authentication. `clientId` comes
from the body or the query, and an order endpoint needs only the order id.

**Out of scope for now** (owner, 2026-12-28): authentication and authorization are added in another session.

### 2.2 Unbounded input meets a quadratic path (read; two independent measurements)

The only limit is Kestrel's 30 MB body. A 20 MB `invoicingDetails.name` is stored
([PlaceOrder.cs:22-25](../../examples/ecommerce-dotnet/Sales/Sales/OnlineOrdering/PlaceOrder.cs#L22)), and each
state change scans and copies all items:
[Order.cs:63](../../examples/ecommerce-dotnet/Sales/Sales/Orders/Order.cs#L63) (`_items.Single`),
[OrderRows.cs:17,29](../../examples/ecommerce-dotnet/Sales/Sales/Orders/OrderRows.cs#L17) (list copy per change).

| Quotes in one online order | Wall time | Allocated |
| -------------------------- | --------- | --------- |
| 1 000                      | 32 ms     | —         |
| 5 000                      | 551 ms    | —         |
| 10 000 (1 MB body)         | 1.4 s     | 1.5 GB    |
| 20 000 (2 MB body)         | 4.9 s     | 6.2 GB    |

```csharp
// validators (PlaceOrder, ConfirmOffer, PriceCart)
RuleFor(command => command.Quotes).Must(quotes => quotes.Length <= 200).WithErrorCode("too-many-items");
RuleFor(command => command.InvoicingDetails.Name).NotEmpty().MaximumLength(200).NoControlCharacters();

// Order: index the items
private readonly Dictionary<ProductUnit, Item> _itemsByUnit = [];
private Item GetItem(ProductUnit unit) => _itemsByUnit[unit];
```

Also bound `TaxId` and the `text` columns. On the rows side, the toolkit's `ReplaceSingle`
(`RowLists.cs`, removed with 4.3) copied the list per change by design; see [4.3](#43-one-state-change-is-written-twice-and-sql-is-linked-by-strings-re-run)
for the option that removes it. With the index and keyed rows, confirming 5000 items went from 655 ms to 62 ms.

**Fixed in `7e4876b4`.**

- The toolkit has a new rule, `MaximumCount(200)`, with the code `maximum-count`. The rules of the items stand in its
  `DependentRules`, so the items of a refused list are not checked.
- A cart, an online order and an offer confirmation take at most 200 products, a name 200 characters, a tax id 20.
- `Order` keeps its items in an `OrderedDictionary` by product unit, so finding an item no longer scans the list.

The checks of the items were a second amplifier. Measured on one online order, body of 1 MB:

| Quotes in the body | Before                                  | After        |
| ------------------ | --------------------------------------- | ------------ |
| 200 000 `null`s    | 1.4 s, 664 MB allocated, 14 MB answer   | 13 ms, 7 MB  |
| 10 000 quotes      | reached the use case (1.4 s, see above) | 400 in 53 ms |

`OrderRows` copied the list per change until 4.3. Left as it is: the body limit is still Kestrel's 30 MB.
A wholesale order grows by one product per request without a limit; with more than 200 products its offer is confirmed
in parts.

### 2.3 "Strict" JSON accepts unknown and duplicate members (re-run)

`{"clientId":"A","clientId":"B"}` and `{"clientId":"A","CLIENTID":"B"}` both create an order for B; unknown
members are ignored. A gateway or audit log that reads the first value disagrees with the application.

```csharp
// DI.Json.cs, next to NumberHandling
options.SerializerOptions.UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow;
options.SerializerOptions.AllowDuplicateProperties = false;
```

Not tried against the suite. Refusing unknown members is a contract decision: see [Decisions](#7-decisions-for-the-owner).

**Fixed in `769b2f09`.** `AddStrictJson` refuses both, in every type of the input and in the keys of a dictionary.

- `errors` names the member with a new code, `unknown` or `duplicate`; `unreadable` would send the client to look at
  the value. The codes are read from the message of `System.Text.Json`; if a later .NET changes it, the answer is
  still a 400, with `unreadable`.
- `UnmappedMemberHandling` also writes `additionalProperties: false` into every OpenAPI schema, also of a response, so
  that a new member of a response would break a client that checks it. The documents leave it out.

### 2.4 A C# value becomes a SQL literal without a sign (re-run for the escape; read for the log)

[SqlExpressionOfT.cs:20](../../toolkits/dotnet/tech/src/NoesisVision.TechToolkit.Persistence/PostgreSql/Expressions/SqlExpressionOfT.cs#L20)
converts any `T` to a literal, so `o.TaxId == command.TaxId.Value` compiles like `o.Status == "placed"`. The
example uses `Param` everywhere; the hazard is for the next developer.

- The value lands in the log: Npgsql logs statement text at Information, not parameters.
- [Literals.cs:24](../../toolkits/dotnet/tech/src/NoesisVision.TechToolkit.Persistence/PostgreSql/Rendering/Literals.cs#L24)
  doubles `'` only. With `standard_conforming_strings = off` (possible up to PostgreSQL 18; 19 refuses the
  setting) the value `\' or true --` leaves the string. With the default setting it is safe.
- [PostgresTypes.cs:48](../../toolkits/dotnet/tech/src/NoesisVision.TechToolkit.Persistence/PostgreSql/Rendering/PostgresTypes.cs#L48):
  `Cast<int>("int union select 2")` passes the type-name check, because `( \w+)*` allows any words.

```csharp
// Literals.Quoted — the E'' form is safe under both settings; the persistence tests pass with it
: text.Contains('\\')
    ? $"E'{text.Replace("\\", "\\\\").Replace("'", "''")}'"
    : $"'{text.Replace("'", "''")}'";
// PostgresTypes: allow only the suffixes that exist
…( (with|without) time zone| varying| precision)?(\[\])*\z
```

For the log leak: an analyzer in `Persistence.Generators` that reports the implicit conversion when the operand is
not a compile-time constant.

**Fixed in `be6f9a66`.**

- The analyzer `SQL102` refuses, as an error, a value that becomes a constant of the SQL and is not fixed in the code.
  `Literal(value)` is the sign that it is meant. The toolkit marks the operators and methods that take constants with
  `[ConstantsOnly]`, and the analyzer reads the mark. `Limit` and `Offset` are not marked: a page size is no secret.
- A text with a backslash, and a `bytea`, is written as `E'…'`.
- After the name of a type, `Cast` takes only the words that PostgreSQL has there, such as `varying` or `with time zone`.
  The dotted part of the old pattern also let any words through, so the fix proposed above was not enough.

### 2.5 Smaller items

| Problem                                                                                                                                   | Where                                                                                                                                                                                                                      | Fix                                                                                 | Check |
| ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ----- |
| Raw request text in the log: CR/LF forges log lines, length unbounded                                                                     | [BadRequestExceptionHandler.cs:23](../../toolkits/dotnet/tech/src/NoesisVision.TechToolkit/Errors/BadRequestExceptionHandler.cs#L23)                                                                                       | replace control characters, cut at 200                                              | read  |
| Online `PlaceOrder` is not idempotent: 5 equal requests give 5 orders; the 503 "check before you repeat" cannot be followed without an id | [OnlineOrderingEndpoints.cs:20](../../examples/ecommerce-dotnet/Sales/Sales/OnlineOrdering/OnlineOrderingEndpoints.cs#L20), [Order.Factory.cs:32](../../examples/ecommerce-dotnet/Sales/Sales/Orders/Order.Factory.cs#L32) | `PUT /orders/{orderId}` with a client-chosen id                                     | read  |
| A unique violation answers 409 and logs nothing                                                                                           | [PostgresExceptionHandler.cs:21](../../toolkits/dotnet/tech/src/NoesisVision.TechToolkit.Persistence/Errors/PostgresExceptionHandler.cs#L21)                                                                               | log the constraint name at Information                                              | read  |
| `Location` is built from the `Host` header; no host filtering, forwarded headers, HSTS or rate limit in the exemplary host                | [Program.cs](../../examples/ecommerce-dotnet/Startup/Program.cs)                                                                                                                                                           | `AllowedHosts`, `UseForwardedHeaders`, `AddRateLimiter`, or a relative `Location`   | read  |
| `NoControlCharacters` lets bidi overrides and zero-width characters into stored names                                                     | [Rules.cs:20](../../toolkits/dotnet/tech/src/NoesisVision.TechToolkit/Validation/Rules.cs#L20)                                                                                                                             | refuse Unicode category `Format` too (owner decides: ZWJ is needed by some scripts) | read  |

**Fixed in `5cc6ef22`, in the toolkit.**

- Log: the message of a refused request is cut after 500 characters, and its control, formatting and line-separating
  characters are logged as `�`. This holds for every handler that logs such a message, not only for a bad request.
- 409: the name of the violated constraint is logged at Information.
- `Location`: `CreatedAtRoute` answers with the path alone, so the `Host` header cannot change it and it is right behind
  a proxy. Its result is now a `CreatedResource<T>` of the toolkit.
- `NoControlCharacters` refuses the Unicode category `Format` and the line and paragraph separators too, except the
  zero-width joiner and non-joiner, which Persian, the scripts of India and emoji need.

The idempotent `PlaceOrder` changes the contract of the example, so the owner moved it to the
[domain problems](2026-12-28-ecommerce-dotnet-domain-problems.md#7-placing-an-online-order-is-not-idempotent-read).
Host filtering, forwarded headers, HSTS and rate limits belong to a deployment, so the example does not have them.

---

## 3. Performance

Baseline: no N+1. Round trips are constant from 1 to 1000 items, every query uses a primary key at 100k orders
and 1M items, and the DSL renders each statement once.

### 3.1 The connection is held across external calls (read)

The first load opens a connection and begins the transaction
([TrackingRepository.cs:128](../../toolkits/dotnet/tech/src/NoesisVision.TechToolkit.Persistence/Dapper/TrackingRepository.cs#L128),
[ScopeTransaction.cs:29](../../toolkits/dotnet/tech/src/NoesisVision.TechToolkit.Persistence/Transactions/ScopeTransaction.cs#L29)).
The wholesale use cases load first, then await pricing and the exchange rate, then save
([WholesaleOrderingService.cs:42-45](../../examples/ecommerce-dotnet/Sales/Sales/WholesaleOrdering/WholesaleOrderingService.cs#L42)).
The connection is `idle in transaction` for the whole external call. With a pool of 5 and a 300 ms exchange-rate
call, 40 concurrent placements took 2453 ms and an unrelated `GetOrder` waited 2395 ms.

```csharp
// TransactionProvider: read without a transaction until the first write
public async Task<T> Read<T>(Func<DbConnection, DbTransaction?, Task<T>> read)
{
    if (_transaction is not null) return await read(_connection!, _transaction);    // read your own writes
    await using var connection = await dataSource.OpenConnectionAsync(cancellation.Token);
    return await read(connection, null);
}
```

The version check in the save already detects a concurrent change. Prototyped: 2453 ms → 319 ms, all 348
persistence tests and 159 specs pass. Decision of the owner: the fast path is for read committed only; a higher isolation level keeps the load inside
the transaction.

**Fixed in `04f81836`.** `TransactionProvider.Read` takes a connection of its own while no transaction has begun and
the level is `ReadCommitted`. Otherwise it reads in the transaction. `TrackingRepository.Load` uses it, so the
transaction begins with the first write. Two things differ from the sketch above:

- At `RepeatableRead` and `Serializable` the first load begins the transaction, as before.
- `OnRollback` no longer needs a transaction. A unit of work that only loaded and then threw is also reported, so the
  repository still forgets the aggregates it loaded, which may be half changed.

A load with `for update` must call `GetCurrent()` first, or its locks end with the load. The README and the doc
comments say so. No repository in the example locks rows.

Measured with a pool of 5 and 40 concurrent placements, before and after:

| Exchange-rate call | Placements        | Failed with 503 | Slowest unrelated `GetOrder` |
| ------------------ | ----------------- | --------------- | ---------------------------- |
| 300 ms             | 2453 ms → 315 ms  | 0 → 0           | 2395 ms → 5 ms               |
| 3000 ms            | 6007 ms → 3032 ms | 30 of 40 → 0    | 5018 ms → 3 ms               |

A placement now takes a connection twice, once to load and once to save. Without a slow call, 40 concurrent placements
on a pool of 5 take 25 to 26 ms instead of 20 to 23 ms (medians of 25 rounds, two runs each). On a pool of 100 the
difference is within the noise.

### 3.2 Smaller items (all read; numbers are the reviewer's)

| Problem                                                                                                               | Where                                                                                                                             | Fix                                                                                               | Gain                                              |
| --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Every wholesale command loads the whole `OrderHeader` (3 statements, 1 round trip) to read `ClientId`                 | [WholesaleOrderingService.cs:132](../../examples/ecommerce-dotnet/Sales/Sales/WholesaleOrdering/WholesaleOrderingService.cs#L132) | read `client_id` in the order's load batch                                                        | 3+1 → 2+1 round trips; `AddToOrder` 2.0 → 1.5 ms  |
| The CTE save is planned on every execution and is used for root-only changes, against the persistence README (`:355`) | [SqlOrderRepository.Orders.cs:54](../../examples/ecommerce-dotnet/Sales/Sales/Orders/SqlOrderRepository.Orders.cs#L54)            | `changes.IsEmpty ? Execute(UpdateRootOnly, …) : …`                                                | 0.41 → 0.09 ms of database time per placement     |
| Pool default 100 equals PostgreSQL's `max_connections`: a burst gets `53300` and 503 instead of queueing              | [Transactions/DI.cs:87](../../toolkits/dotnet/tech/src/NoesisVision.TechToolkit.Persistence/Transactions/DI.cs#L87)               | default `MaxPoolSize` about 30 unless the connection string sets it; state the rule in the README | 256 clients: 0 instead of about 19 errors per 4 s |
| Random UUID v4 as leading key of the largest index                                                                    | [OrderId.cs:19](../../examples/ecommerce-dotnet/Sales/Sales/Orders/OrderId.cs#L19)                                                | `Guid.CreateVersion7()`                                                                           | bulk insert 2029 → 1172 ms, WAL 96 → 51 MB        |

**Fixed in `142a3255`.** All four:

- `Order.Repository.GetWithClientBy` loads the order and its client in one round trip and replaces `GetBy`. The client is
  not a part of `Order`, so the method returns both.
- `SqlOrderRepository` runs the plain root update when no item and no note changed. The README shows the lines.
- `AddTransactions` limits the pool to 30 connections, unless the connection string sets `Maximum Pool Size`. A higher
  `Minimum Pool Size` raises the limit. The README has the rule for several instances.
- `OrderId.New` creates version 7 ids. `OrderNoteId` stays random, because the index of the notes starts with the order.

`SqlOrderRepositoryTests` in the example saves and loads both aggregates with and without changed child rows. It is
now the only caller of `GetHeaderBy`, because no use case changes a header.

| Measured, orders of 10 items            | Before        | After         |
| --------------------------------------- | ------------- | ------------- |
| Round trips of a wholesale command      | 3 + commit    | 2 + commit    |
| `GetOffer`, median of two runs          | 1.11, 1.20 ms | 0.85, 0.87 ms |
| `ConfirmOffer`                          | 2.50, 2.58 ms | 1.67, 1.62 ms |
| `AddToOrder` of a product in the order  | 2.51, 2.88 ms | 1.96, 1.67 ms |
| 503 responses, 256 clients, four rounds | 52 of 8701    | 0 of 16057    |
| Flows per second, 256 clients           | 428 to 568    | 598 to 1250   |

The gain of version 7 ids in the table above is the reviewer's number and was not measured again.

---

## 4. Readability and "no magic"

### 4.1 Wiring mistakes pass `VerifyUseCases` (re-run)

[VerifyUseCases](../../toolkits/dotnet/tech/src/NoesisVision.TechToolkit/Application/DI.UseCases.cs#L67) checks
only what `AddBehaviorsOf` registered. Two likely mistakes start cleanly:

- **A forgotten `AddBehaviorsOf`.** Removing [SalesModule.cs:56](../../examples/ecommerce-dotnet/Sales/Sales/SalesModule.cs#L56):
  the host starts, then _every_ endpoint answers 500 with `Failure to infer one or more parameters`, the wholesale
  ones too (58 of 159 specs fail). The message names neither the use case nor `AddBehaviorsOf`.
- **`DecorateUseCasesOutermostFirst` before a later `AddBehaviorsOf`**
  ([DI.UseCases.cs:44](../../toolkits/dotnet/tech/src/NoesisVision.TechToolkit/Application/DI.UseCases.cs#L44)):
  the later use cases run with no validation and no transaction. An online order answers 201 and is never committed.

```csharp
// Program.cs: verify after the endpoints are mapped, and cover what they ask for
app.MapGroup("/api")….MapWholesaleOrdering().MapOnlineOrdering();
await app.VerifyUseCases();
// "POST /api/online/orders/v1 asks for UseCase<PlaceOrder, OrderPlaced>; no AddBehaviorsOf registered a behavior that takes PlaceOrder."

// Decorators: keep the ordered list in the container and apply it when a use case is created,
// so the order of the two calls no longer matters.
```

Related: no production code names a behavior. `WholesaleOrderingService.PlaceWholesaleOrder` has no reference
besides its definition, and "find usages" returns nothing. Registering by method group
(`.AddBehavior(WholesaleOrderingService.PlaceWholesaleOrder)`) costs 10 lines for 2 and gives navigation and a
compile error on rename. The BDD toolkit already takes behaviors this way.

**Fixed in `5355e624`.**

- `VerifyUseCases` also reads the handlers of the mapped endpoints and stops the start when one asks for a use case that
  nobody registered. It names the endpoint, the use case and the way out: call `AddBehaviorsOf`, or use the output type of
  the registered behavior. The example calls it after its endpoints are mapped. A call before them checks what it
  checked before, and no endpoint. ASP.NET stops at the first endpoint it cannot bind, so the next start can name more.
- Decorators apply whatever the order of the calls. Each registration takes them off, registers, and puts them on
  again. A decorator that several modules add runs once; it ran twice before. Those of a later call now run inside
  those of an earlier one; they ran outside before.
- The handlers of commands, queries and events had the same trap and use the same code now (`Decorators`). A second
  `AddEventHandlers` after the decorators registered each handler twice, and this is fixed too.

Registering by method group is not added: it needs overloads for each number of parameters (decision 7).

### 4.2 A red spec does not say why (re-run)

- An unexpected 500 at API level prints only `500 InternalServerError: Internal Server Error.` The cause is in the
  response (`exception.type`, `exception.message`, Development only), but
  [ApiDriver.cs:139](../../toolkits/dotnet/bdd/src/NoesisVision.BddToolkit/ApiDriver.cs#L139) does not read it, and
  [SalesApp.cs:29](../../examples/ecommerce-dotnet/Sales/Sales.Specs/Support/SalesApp.cs#L29) clears the log.
- A failed `Then` prints the expression and "is false", never the values
  ([ScenarioRun.cs:76](../../toolkits/dotnet/bdd/src/NoesisVision.BddToolkit/ScenarioRun.cs#L76)).

```csharp
// ApiDriver.FailureOf
return new ApiRequestFailed(behavior, response.StatusCode, code, exception ?? detail ?? title, errors);
// exception = "Npgsql.PostgresException: 42703: column \"changeditemorderid\" does not exist"

// ScenarioRun.Check: the run already holds each step's output; print it on failure
//   orderPlaced.PlacedOn == Tomorrow is false.
//     output of When "the client places the order": OrderPlaced { …, PlacedOn = 2026-01-01T00:00:00Z }
```

**Fixed in `a5318800`.**

- Every failure of a scenario lists the steps with their outputs, also an output that the scenario does not take.
  `OutputText` writes them, because the `ToString` of a record shows a list by the name of its type. It cuts long and
  circular outputs and never throws. It runs only when a scenario fails.
- `ApiRequestFailed` says the type and the message of the application's exception, and its stack trace comes before that
  of the driver. They are in the response in Development only, which is the default of `WebApplicationFactory`.

A condition itself still prints as text: C# gives the toolkit only its value `false`. What a rule scenario reads from its
subject, such as `_order.IsPlaced`, is not shown either.

### 4.3 One state change is written twice, and SQL is linked by strings (re-run)

- "What `ProductAmountIncreased` does" lives in
  [Order.cs:50-61](../../examples/ecommerce-dotnet/Sales/Sales/Orders/Order.cs#L50) and again in
  `OrderRows.cs:13-25`. Two test classes exist
  only to keep them in step. A new state change needs five edits, and a missed `.Set(…)` still compiles.
- In [SqlOrderRepository.Orders.cs](../../examples/ecommerce-dotnet/Sales/Sales/Orders/SqlOrderRepository.Orders.cs#L29),
  `"orders"` repeats `[Table("orders")]`; `WithChanges("Items", …)` (`:57`) must match `"ChangedItems"` (`:76`) and
  `"AddedItems"` by naming convention. At the time of the review, changing the header statement's names to
  `"TypoNotes"` compiled and all 159 specs passed.

Options: (a) use the snapshot base `TrackingRepository<Order, OrderId, OrderRows>` with `ToRows(order, version)`.
It deletes `OrderRows.Apply`, both agreement tests and the replay in `InMemoryOrders`, and removes the per-change
list copy of [2.2](#22-unbounded-input-meets-a-quadratic-path-read-two-independent-measurements).
(b) Keep state changes, and let the base class take table, id and the change-set names from the generated table:

```csharp
private static readonly RowChanges<OrderItemRow> ItemChanges = StoredItems.Changes("Items");
var changedItem = ItemChanges.Changed;                         // unnest(@ChangedItems…) as changed_item
… new DynamicParameters(current.Root).With(ItemChanges, changes)
```

**Correction: the specs do execute the SQL now.** `SqlOrderRepositoryTests`, added with 3.2 in `142a3255`, saves and
loads orders and headers after each kind of change. Two mistakes planted together, `"TypoNotes"` and a removed
`.Set(…AgreementExpiresOn…)`, compile and make 4 of 170 specs fail.

**First half, the state change written twice: fixed.** `StateChangeRepository` takes the rows from the
root, with the `ToRows(aggregate, version)` of every other repository. The state changes only tell whether there is
anything to save, so placing a placed order still writes nothing. This is neither (a), which writes on every `Save`,
nor (b).

- Both roots keep their state private. The rows are types nested in them, `Order.Rows` and `OrderHeader.Rows`, in the
  layer `Adapters`. They read the private state and restore it. Getters on `Order` were tried first and rejected:
  they gave out items that other code could change without a state change.
- `RestoreFrom(id, stateChanges)` is now the only other way to restore a root, and a scenario describes its order with it.
- `OrderNote` is immutable, so code that reads `OrderHeader.Notes` can no longer edit a note past the header.
- Removed: `Apply` and `WithVersion` of the repository, `OrderRows.Apply`, `OrderHeaderRows.Apply`, `RestoreFrom` with
  the state as arguments, the replay in `InMemoryOrders`, and `ReplaceSingle`, which nothing else used.
- The agreement tests now check that a root restored from its rows has the same state after every kind of change.
- A column that the domain does not know must stay out of the rows. Before, `Apply` carried its value along.
- A root that another repository loaded and that has new changes is refused by the primary key, as in a
  `TrackingRepository`, and no longer with a `DesignError`.

**Second half, SQL linked by names: open.** `RootTable`, the names of the change sets and the hand-written `.Set(…)`
stay as they are. A test that saves and loads after every kind of change finds such a mistake, and the README asks
for one.

### 4.5 Smaller items (read)

| Problem                                                                                                                                                                             | Where                                                                                                                                                        | Fix                                                                                                |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| Two application models in one package (`UseCase` and `CommandHandler`/`QueryHandler`, 339 lines); the README shows both for the same command; no example uses the handlers          | [tech/README.md:78](../../toolkits/dotnet/tech/README.md#L78)                                                                                                | name one as the model, move the other behind one README section                                    |
| Queries answer with `[Event]` types (`GetOffer` → `OfferCalculated`); `PriceCart` is a `[Command]` that changes nothing; 13 errors are `[ValueObject]`                              | `WholesaleOrdering/OfferCalculated.cs:6`, `OnlineOrdering/PriceCart.cs:8`, `Orders/OrderAlreadyPlaced.cs:4`                                                  | `[Dto] OfferDetails`, `[Query] GetCartPrices`; an error stereotype or none                         |
| In specs, each route, error code and the JSON options have a second home                                                                                                            | `Sales.Specs/Support/SalesApi.cs:16-47`, `SalesJson.cs`                                                                                                      | `ApiDriver` reads routes from endpoint metadata; `.Refusals(assembly)`; JSON options from the host |
| A scenario runs while its chain is built and converts to a finished `Task`; the README does not say so, and its `Behavior` snippet no longer matches the example it was copied from | [bdd/README.md:66](../../toolkits/dotnet/bdd/README.md#L66), [ScenarioRun.cs:124](../../toolkits/dotnet/bdd/src/NoesisVision.BddToolkit/ScenarioRun.cs#L124) | one README sentence; correct the output type                                                       |

**Fixed in `b100278c`.**

- **One model.** The use case is the model in all three READMEs. The command and query handlers have one section,
  "Command and query handlers", for applications that already have them. The registration example of the API package
  mapped a use case but registered handlers only; it registers the use case now.
- **Stereotypes.** `GetOffer` answers with `[Dto] OfferDetails`, `GetQuickQuote` with `[Dto] QuickQuoteDetails`, and
  `[Query] GetCartPrices` with `[Dto] CartPrices`. Routes and JSON are the same; the schema names in the OpenAPI
  documents change with the types. The behavior is still "Price cart".
- **Errors stay `[ValueObject]`.** `NoesisVision.Annotations` 0.2.3 has no stereotype for an error, and a type without
  one is not found by the scan, so "none" would take the errors out of the system model. The toolkits mark their own
  errors the same way. A stereotype of its own needs a release of the annotations first.
- **One home.** `new ApiDriver(http, services)` takes the JSON options of the application and sends a behavior to the
  one endpoint whose handler asks for its use case; `Map` wins over it. `Refusals(assembly)` makes each `DomainError`
  from its code. `VersionedEndpoints` puts the version of an endpoint into its metadata (`FixedRouteValue`). In the
  example, `SalesApi.cs` and `SalesJson.cs` (70 lines) are gone, for one short method in `SalesApp.cs`. The price: a
  scenario no longer fails when a route or an error code changes. Other specs still name 8 of the 10 routes, all but
  `/orders/items` and `/quick-quotes`. No spec names any of the 13 error codes now.
- **BDD README.** It says that each step runs while the chain is built, and the snippets have the output type of the
  example.

Found on the way: `SqlOrderRepositoryTests.AStaleOrderIsNotPlaced` of 3.2 failed in about every third run. It added a
second product with a random id, and items are loaded in the order of their ids. It adds the same product now.

---

## 5. Corrections made during cross-checking

- **Enum lists.** The security report said every comma-separated list ends in a 500. The bug reviewer's probes
  show some are served silently for another member, which is worse. Merged into 1.3.
- **Literal escaping.** Reported as SQL injection. It needs `standard_conforming_strings = off`, which is not the
  default and which PostgreSQL 19 (the version the specs run on) refuses. Kept as hardening; the log leak stands.
- **Stack traces in responses.** Three reviewers saw them and asked. The security reviewer checked Production:
  bodies are opaque for 12 kinds of failure. The detail is Development-only, by design. Not a finding.
- **"Price tampering failed."** True for prices a client sends. The server's own calculation can still go
  negative (see the domain document); the security run had special offers switched off.
- **Quadratic timings.** Security measured 16 000 quotes at 14 s, performance 20 000 at 4.9 s. The first was a
  Debug build. Both curves are quadratic; this document quotes the Release numbers.
- **Decorator order.** The bug reviewer suspected it and did not test it. The lead ran it: confirmed, see 4.1.
- **README snippet.** Reported as "does not compile". It is an illustration, not example code; the real defect is
  that it went stale against the example it copies. Moved to 4.5.
- **Note order and the header statement** only matter if the notes feature stays (see the domain document).
- **Stale worktrees.** All four reviewer worktrees started 23 commits behind (`origin/main`). Each reviewer moved
  to `bede3413` before reviewing; the lead checked the cited lines against `bede3413`.

## 6. What holds

Checked by one reviewer and, where marked, confirmed by a second:

- **No lost updates** (bugs and security, independently): 24 parallel adds to one order give 200s and 409s, and
  the stored amount equals the number of 200s; 12 parallel placements give one `OrderPlaced`.
- **Production error bodies leak nothing**: no exception text, SQL, constraint name or connection string, for
  unique, foreign-key and not-null violations, timeouts, deadlocks and an unreachable database.
- **SQL injection through the API fails**; DSL literals, identifiers and parameter names resist 17 hostile strings
  on the default server setting. `RawSql` does not compile with a string variable.
- **No N+1**, set-based child writes, primary-key access for every statement, statements rendered once.
- **No vulnerable packages**; no security analyzer hits; OpenAPI is off in Production.
- **`CollectionChanges.Between`** matched a naive diff on 200 000 random list pairs.
- **Stage types and analyzers** give readable errors for steps out of order and wrong behavior types.

## 7. Decisions of the owner

| #   | Question                                  | Decision (2026-12-28)                                                                            |
| --- | ----------------------------------------- | ------------------------------------------------------------------------------------------------ |
| 1   | Identity in the example (2.1)             | Out of scope for now; added in another session.                                                  |
| 2   | Rounding policy                           | Out of scope: a domain problem, see the other document.                                          |
| 3   | Unknown JSON members (2.3)                | Refuse them.                                                                                     |
| 4   | Notes and the invoicing setter            | Out of scope: a domain problem.                                                                  |
| 5   | Expired agreements                        | Out of scope: a domain problem.                                                                  |
| 6   | Rule A6 against "failures are exceptions" | A failure that domain logic does not treat in a special way is an exception. A6 is narrowed.     |
| 7   | Generate the arity overloads              | No.                                                                                              |
| 8   | Outbox port                               | Out of scope: a domain problem.                                                                  |
| 9   | `default` of a value object               | Keep the structs. Add an analyzer, if one can catch the mistake at compile time (queue item D9). |
| 10  | Toolkit restore sources                   | Add `nuget.config` with `<clear/>` and source mapping (queue item D10).                          |

**D9. Fixed in `f9dc43fb`.** `TECH101`, an error, in a new analyzer inside the package `NoesisVision.TechToolkit`.
It reports `default`, `new T()` and any `…OrDefault()` without a default value, when they give a struct that is a value
object and has a constructor with parameters. It allows `T?`, `== default`, and `default` for an `out` parameter, which
`TryParse` needs. It cannot see the items of a new array, a field that nobody assigns, `default` in generic code, or a
value that a serializer or Dapper makes, so the `NotEmpty` rules of the validators stay. The domain and the
startup of the example have no such mistake. Its specs send `default` on purpose in 3 places, so `Sales.Specs.csproj`
turns the rule off.

**D10. Fixed in `d213b654`.** `toolkits/dotnet/nuget.config` clears the inherited sources and maps every package to
nuget.org. Before, a restore also used the sources of the machine: with an empty package folder, `NoesisVision.Annotations`
0.2.3 came from a local feed of the owner, and not from nuget.org. Now it comes from nuget.org, also when `--source` adds
that feed. To try an unpublished package, add its source and its pattern to this file. A copy that is already in the
package folder of a machine stays in use, because NuGet does not download the same version again.

One note on the build: the example pins toolkits `0.4.0`, and nuget.org has `0.3.0`. Until `0.4.0` is published,
a clean clone fails to restore (`NU1102`). The review ran against a feed packed from `bede3413`.
