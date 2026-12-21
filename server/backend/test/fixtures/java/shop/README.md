# Java projection fixture

A small annotated Maven build the Java parser's unit tests project onto the
system model (`test/unit/java-parser.spec.ts`). Every type and member
is there to show one rule of the system model builder in
Java: the nested `Order.Repository`, the `@Event` record, record components
as properties (R5.7) beside a public field, `OrderLine`'s private `product`
behind its fluent getter (R5.8), the `Map` field no word in the
model has, the overloaded `addLine`, `@QueryHandler` fixing a type (R9.4),
the chain `handle → logTotal → total`, the `internal` package
`.noesis/settings.json` drops, the unannotated `SqlOrderRepository` whose calls
count for the interface's behaviors.
`OrderSummary` is a `@Dto` record in a `@Layer`, one component a copy
(`@IsNotSourceOfTruth`) and one left out (`@ExcludeFromScan`), each mark
reaching the component's field; `SmtpNotifier` is an `@OutAdapter` named by
its annotation, whose package-private `send` is a behavior by `@Behavior`,
named by it, without its excluded parameter.

`code-model/` is the Java parser's output over these sources and is
committed, so the server's tests need no JDK. Regenerate it after changing
the sources (from this directory, with the plugin installed once by
`mvn -q install -DskipTests` in `code-parsers/java`):

```sh
rm -rf code-model
mvn -B -q -ntp -Dnoesis.out=. -Dnoesis.repository=shop -Dnoesis.revision=fixture \
  process-classes noesis:parse
```
