# 2. TECH101: ask what a method returns, not only what it is called

**Component:** `DefaultValueObjectAnalyzer`. Committed as `f9dc43fb`.
**Kind:** fewer false reports, two more cases found.

## What is wrong today

The rule reports every method whose name ends with `OrDefault`.

- It reports a hand-written `OrderId FindOrDefault() => OrderId.New();`, which never gives a default. If the method did
  contain a `default`, the rule would report it there.
- It misses `ids.Find(…)`, `ids.FindLast(…)` and `Array.Find(…)`, which give `default` when nothing matches.

Checked again on `main` at `8bbf82a7`: both points are still there, and three of the four tests below fail.

## Proposal

A method can create the default of a value object only when its _original_ definition returns a type parameter. `Find` is
also a common name for a method that throws, so for it the return type must be `T?`, as the base class library declares it.
`Nullable<T>.GetValueOrDefault()` returns a plain `T`, so the `OrDefault` names do not need the annotation.

```csharp
        IInvocationOperation { TargetMethod: var method } => GivesTheDefaultOfItsTypeParameter(method),
        _ => false,
    };

    private static bool GivesTheDefaultOfItsTypeParameter(IMethodSymbol method) =>
        method.OriginalDefinition is { ReturnType: ITypeParameterSymbol, ReturnNullableAnnotation: var annotation }
        && (method.Name.EndsWith("OrDefault", StringComparison.Ordinal)
            || method.Name is "Find" or "FindLast" && annotation == NullableAnnotation.Annotated)
        && !method.Parameters.Any(parameter => parameter.Name == "defaultValue");
```

## Tests added

| Code                                       | Reported |
| ------------------------------------------ | -------- |
| `ids.Find(id => …)`                        | yes      |
| `Array.FindLast(ids, id => true)`          | yes      |
| `OrderId FindOrDefault() => OrderId.New()` | no       |
| `T Find<T>(int id) => throw …`             | no       |

The last one passes today. It keeps the new check of `Find` from reporting too much.

The part about the README is settled: `main` already tells a project of specs to set `<NoWarn>$(NoWarn);TECH101</NoWarn>`.

## Not proposed

`DefaultIfEmpty().First()`, `await rows.FirstOrDefaultAsync()`, the items of `new OrderId[3]` and a method group stay unseen.
Each would need its own code for a rare case. The README lists what the rule does not see. Add the async case and `ids.Find(…)` there.
