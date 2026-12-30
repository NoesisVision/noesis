# C# coding guidelines

Code reads like the domain: expressive, consistent, never compressed into
clever one-liners. Uses C# 15, NodaTime and the `NoesisVision.TechToolkit*`
packages. Their READMEs describe the API; use it before writing your own
infrastructure. Where existing project code differs, follow the project.

## Types

| Concept                               | Shape                                                              |
| ------------------------------------- | ------------------------------------------------------------------ |
| Value object                          | `readonly record struct`; over one value, also `ValueObject<T>`    |
| Command, query, event, DTO, row       | positional `sealed record`                                         |
| Closed set of alternatives            | `union` of `sealed record` cases, behavior in `switch` expressions |
| Aggregate, root entity                | `sealed partial class : RootEntity<TId, StateChanged>`             |
| Entity inside an aggregate            | `sealed class : Entity<TId>`                                       |
| Repository, provider, gateway, policy | interface named by its role                                        |
| Domain service, factory, adapter      | `sealed class` with a primary constructor                          |

- `internal` and `sealed` by default. One type per file; a nested type of an
  aggregate in `Order.Item.cs`.
- Namespaces name business concepts, never technical layers.
- Every type has its `NoesisVision.Annotations` stereotype and its `[Layer]`.
  A nested type needs a `[Layer]` only when it differs from the outer one.
- No `I` prefix, no `Async` suffix, no `Entity`, `VO`, `Mapper` or `Helper`
  names.
- Primitives do not cross a domain signature when a value object exists.
- Dates and times are NodaTime types. The use case reads the clock and
  passes `now` to the domain.
- Lists in contracts are `ImmutableArray<T>`.

## Order of members

1. Fields and properties; a backing field directly above its property.
   Prefer the `field` keyword to a backing field.
2. Constructors.
3. Static factory methods, `TryParse` included.
4. Other methods; a private method directly below the last method that uses it.
5. Operators.
6. `Equals`, `GetHashCode`, `ToString`.
7. Nested types.

## Methods

- A static factory adds meaning (`New()`, `Zero(currency)`); one that only
  repeats the constructor does not exist. It is a method, not a property.
- `TryGet…(…, out …)` or a nullable `Find…` when absence is normal; `Get…`
  throws.
- Guards first, one `if` and `throw` each. No `else` after `return` or
  `throw`.
- `=>` for one expression, a block for steps. LINQ for one clear
  transformation; `foreach` when it needs branches or accumulation.
- Name lambda parameters after what they are (`item`, not `x`), except in
  operators. Name an argument whose literal does not explain itself
  (`Version: 0`).
- A `switch` expression over a union has no discard arm, so a new case breaks
  the build. A `switch` over an enum, and a `switch` statement, end with
  `throw new DesignError(…)`.

## Domain

- A value object is valid once it exists: it checks itself in the constructor
  or in `init`, so `with` cannot bypass the check.
- A behavior of a root checks its rules, then ends with `Record(…)` and
  returns the state changes. Only `Apply` changes state, and it decides
  nothing.
- State changes are the cases of a nested `StateChanged` union, handled by
  pattern matching, not by polymorphism.
- Pass collaborators to the behavior as arguments; a root holds none.
- The domain knows no DTO, row, SQL or HTTP.
- A root keeps its state private. Its rows are a nested `Order.Rows` in the
  layer of the adapters, which maps the state both ways. The root itself never
  uses it.

## Errors

- `InvalidValueError`: the value is never valid, such as an empty id. A value
  object throws it.
- `OperationRefusedError`: the operation is not allowed now, such as a change of
  a placed order. A subclass for each one a scenario expects.
- `CorruptedDataError`: data that was read breaks a rule, such as a stored price
  without its currency. In a query or an adapter of another system, convert the
  data in `ReadData.Of(resource, id, …)`; a repository does it by itself.
- `ImpossibleStateError`: this cannot happen while all code and data are
  correct, such as prices of one order in two currencies.
- `DesignError`: a mistake in the code for certain, whatever the data.
  `NotFoundException`: a missing resource.
- `TemporaryError`: another system is not available now and has done nothing.
  An adapter throws it, so that the work can be repeated later.
- Each `InvalidValueError` and `OperationRefusedError` has a stable kebab-case
  `code` for clients, named after the reason. The message is for the log only.
- Validation rules of your own, `Must` and `Custom`, set an error code.

## Application and adapters

- A use case is a static method that takes its dependencies and returns
  `UseCase<TInput, TOutput>`. It loads, calls the domain, saves and maps; it
  holds no business rule.
- A `Validator` nested in the input checks what the input alone can show.
  The domain checks everything else.
- A query reads its details through a finder, not through an aggregate.
- A mapping is a method on the outer type: `QuoteDto.From(quote)`,
  `quoteDto.ToQuote()`. No mapping classes, no mapping by reflection.
- Rows are flat records marked `[Table]`. SQL is written with the toolkit's
  DSL and kept in `static readonly` statements.
- Enums are stored under `[StoredAs("…")]` names, never by `ToString()` or
  number.
- Wiring is explicit, in one `Add…` extension per module.

## Comments

None in application code: a better name replaces a comment. In a reusable
library, inline docs say what a member does, never who uses it.
