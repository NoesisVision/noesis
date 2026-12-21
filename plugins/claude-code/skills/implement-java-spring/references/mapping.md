# From the design document to Java

How each element of a design document becomes Java that the Noesis Java
scanner reads back as the same element. The scanner works on compiled
classes:

- a **module** is a package;
- a **building block** is a type annotated with one of the
  `vision.noesis.annotations` stereotypes;
- a **message**, a building block of type `command`, `query` or `event`,
  is a type annotated `@Command`, `@Query` or `@Event`;
- a **behavior** is a public, non-synthetic method of a building block.
  An application service's behavior also carries `@CommandHandler`,
  `@QueryHandler` or `@EventHandler` after the message it takes; no other
  building block's does. The handler annotation only marks the method as
  a behavior: the scanner reads what it does from its messages, and a
  behavior has no type.

An application service's behavior handles the message it takes as a
parameter, of the kind its annotation names (an `@EventHandler` handles an
event, not a command).
Any behavior sends each message it constructs.

Handler annotations stay on application services so that every command and
query has one handler, the use case's entry point. An aggregate method that
takes the same command (`QDoc.create(CreateQDoc command, …)`) works on it
but does not handle it.

So names, packages, annotations and the public surface are the contract
with the next scan. Everything below follows from that.

## Modules and packages

A module id spells a path: `module|qdocmanagement.preparation` is the
module `preparation` inside the root module `qdocmanagement`. Each segment
is one package level.

1. **Find the root module's package.** For a root module the system model
   has, take the package from the `source.path` of its module or of any of
   its building blocks. For a new root module, take the package of the
   `@SpringBootApplication` class: when its last segment is the root
   module's name (`com.example.qdocmanagement` for `qdocmanagement`), it is
   the root module's package; otherwise the root module's package is that
   package plus the root module's name.
2. **Append the rest of the path**:
   `module|qdocmanagement.preparation` is
   `com.example.qdocmanagement.preparation`.
3. **Make each segment a valid package name**: lower case, letters and
   digits only. A module `credit-notes` lives in `creditnotes`. Report such a
   rename: the scanner names a module after its package.
4. **Describe every module**, the root included, in its
   `package-info.java`, with its definition as Javadoc. The package is the
   module: no annotation marks it, and the scan reads no definition for it.

```java
/**
 * Everything that happens to a QDoc from its creation until its first
 * version is shared for review.
 */
package com.example.qdocmanagement.preparation;
```

Never add packages for technical roles (`domain`, `application`, `model`,
`service`, `port`, `impl`) inside a module: the scanner would read each as
a module of its own. The role of a type is carried by its annotation, and a
building block lives directly in the package of its module.

## Building blocks

A building block `building_block|qdocmanagement.preparation.QDoc` is the
type `QDoc` in the package of `module|qdocmanagement.preparation`, in
`src/main/java/<package as path>/QDoc.java`. The type name is the building
block's name, verbatim. The design document's `type` picks the shape and
the annotation:

| `type`                | Java shape                                                         | Annotation                               |
| --------------------- | ------------------------------------------------------------------ | ---------------------------------------- |
| `aggregate`           | `public final class`, the aggregate root                           | `@AggregateRoot`                         |
| `entity`              | `final class`, package-private when only its aggregate uses it     | `@DomainEntity`                          |
| `value_object`        | `public record`; an `enum` for a closed set of values (below)      | `@ValueObject`, or `@Identifier` (below) |
| — an identifier       | `public record` with one component                                 | `@Identifier`                            |
| `command`             | `public record`                                                    | `@Command`                               |
| `query`               | `public record`                                                    | `@Query`                                 |
| `event`               | `public record`                                                    | `@Event`                                 |
| `dto`                 | `public record`, data only                                         | `@Dto`                                   |
| `domain_service`      | `public final class`, or a `@FunctionalInterface` for one decision | `@DomainService`                         |
| `application_service` | `public class` with constructor-injected collaborators             | `@ApplicationService`                    |
| `repository`          | `public interface`                                                 | `@Repository`                            |
| `factory`             | `public final class`                                               | `@Factory`                               |
| `gateway`             | `public interface`, the port; never its implementation             | `@Gateway`                               |
| `provider`            | `public interface`, the port; never its implementation             | `@Provider`                              |
| `publisher`           | `public interface`, the port; never its implementation             | `@Publisher`                             |

`@Dto`, `@Gateway`, `@Provider` and `@Publisher` are in `noesis-annotations`
after 0.1.0. In a build on 0.1.0, leave such a type unannotated and report
that the scan will not read it until the build moves on.

A design document types identifiers as `value_object`. Tell them apart by
their definition and their use:

- **Identifier**: the type of a piece of state named `id`, or named
  `<Something>Id` with a single `value` piece of state (`QDocId`, `UserId`).
- **Enum**: a value object with one `value` piece of state whose `Structure`
  rule names a closed set of values ("takes exactly one of two values:
  active, archived") is an `enum` with one constant per value, in upper
  snake case (`ACTIVE`, `ARCHIVED`).

Annotate exactly one stereotype per type. Types the design document does
not name carry none: exceptions, test doubles, test data builders. Only
an application service's behaviors carry a handler annotation: never a
method of another building block, and never a method that is not a
behavior (package-private helpers, accessors, `equals`).

### `extends` relations

A base building block that others reach by this relation is a Java interface
carrying the base's own annotation; each implementer `implements` it. Make
it `sealed ... permits` when all implementers live in one package.

### Javadoc

A type's Javadoc is its building block's definition. An aggregate's Javadoc
adds the invariants it protects, one line per rule attached to it. Write
them in the dominant language of the design document; do not translate.

## State

Each `has_state` relation from a building block is one of its record
components or `private final` fields (a plain `private` field when a
behavior changes it), named exactly as the relation's `name`. The scan
reads it back the same way, so a `CreateQDoc` record with a
`List<UserId> authors` component is:

```json
{
  "kind": "has_state",
  "from": "building_block|qdocmanagement.preparation.CreateQDoc",
  "to": "building_block|qdocmanagement.preparation.UserId",
  "name": "authors",
  "cardinality": "*"
}
```

Its `to` gives the element type:

| `to`                  | Java type                                                            |
| --------------------- | -------------------------------------------------------------------- |
| `primitive\|string`   | `String`                                                             |
| `primitive\|integer`  | `int` (`long` when the definition says counts grow past two billion) |
| `primitive\|decimal`  | `BigDecimal`, never `double`                                         |
| `primitive\|boolean`  | `boolean`                                                            |
| `primitive\|date`     | `LocalDate`                                                          |
| `primitive\|datetime` | `Instant`                                                            |
| `primitive\|duration` | `Duration`                                                           |
| `primitive\|uuid`     | `UUID`                                                               |
| `building_block\|…`   | the type of that building block                                      |

Its `cardinality` says how many:

| `cardinality` | Java                                                                                                                                         |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `1`           | the type, checked with `Objects.requireNonNull` on construction                                                                              |
| `0..1`        | the type, boxed for a primitive, which may be `null` in its field or component; where a class exposes it, the accessor returns `Optional<T>` |
| `*`           | `List<T>` of the boxed type, held as an unmodifiable copy and checked non-null; empty is allowed unless a rule says otherwise                |

`*` says nothing about emptiness: a list that must not be empty is a rule's
to require, enforced where the rule is attached. The model keeps no order
of state; order the components as they read best, the identifier first.

A piece of state typed by another aggregate breaks the aggregate rules
([building blocks](building-blocks.md#aggregates)): hold that aggregate's
identifier instead, and report it as a deviation.

## Behaviors

A behavior `behavior|qdocmanagement.preparation.QDoc.create` is the public
method `create` of the type `QDoc`.

- **Name**: the behavior's name, verbatim. One name, one behavior: Java
  overloads of it are the same behavior.
- **Parameters**: one per `has_input` relation from the behavior, in the
  order of their `position`, each named as the relation's `name` and typed
  by its `to` and `cardinality` as in [State](#state). A `0..1` input that
  comes last is left out of an overload without it; one that does not come
  last is a parameter that may be `null`, and its Javadoc says so. Spring
  Boot's parent POM compiles with `-parameters`, which keeps the names in
  the bytecode the scanner reads; keep it that way.
- **Return type**: `void` without a `has_output`; with one, its `to`: the
  type for `1`, `Optional<T>` for `0..1`, `List<T>` for `*`. A behavior has
  at most one output, always named `result`.
- **Static or instance**: a behavior of a block whose output is that same
  block creates it, so it is a `public static` factory method
  (`Version.createFirst(...)` returns a `Version`). Every other behavior
  is an instance method.
- **Handler annotation**: a behavior has no type; on an application
  service, the method carries the handler annotation of the message it
  takes: `@CommandHandler` for a `command`, `@QueryHandler` for a `query`,
  `@EventHandler` for an `event`. One that takes no message carries
  `@QueryHandler` when it only reads and `@CommandHandler` otherwise.
  Every overload of the behavior carries the same one. On any other
  building block a behavior has no annotation.
- **Interfaces**: on a repository or an outgoing port, the
  behavior is an abstract method, unannotated; no implementation is in
  scope.
- **Actors**: a behavior says nothing about who calls it, and every
  behavior is a `public` method, because the scanner sees only public
  methods. The actors of a use case — those that perform a manual process
  of the design document that invokes it — are written nowhere in the
  code: the scan reads no actor from Java yet.
- **Javadoc**: the behavior's definition; `@param` for each input and
  `@return` for the output, in the words of the definitions of the blocks
  they are typed by.

The signature
`public static Version createFirst(List<UserId> authors, List<UserId> reviewers, List<UserId> approvers)`
is read back as these relations:

```json
[
  {
    "kind": "has_input",
    "from": "behavior|qdocmanagement.preparation.Version.createFirst",
    "to": "building_block|qdocmanagement.preparation.UserId",
    "name": "authors",
    "cardinality": "*",
    "position": 1
  },
  {
    "kind": "has_input",
    "from": "behavior|qdocmanagement.preparation.Version.createFirst",
    "to": "building_block|qdocmanagement.preparation.UserId",
    "name": "reviewers",
    "cardinality": "*",
    "position": 2
  },
  {
    "kind": "has_input",
    "from": "behavior|qdocmanagement.preparation.Version.createFirst",
    "to": "building_block|qdocmanagement.preparation.UserId",
    "name": "approvers",
    "cardinality": "*",
    "position": 3
  },
  {
    "kind": "has_output",
    "from": "behavior|qdocmanagement.preparation.Version.createFirst",
    "to": "building_block|qdocmanagement.preparation.Version",
    "name": "result",
    "cardinality": "1"
  }
]
```

### When the signature cannot be written as given

Keep the name and the inputs, choose the closest signature that compiles,
and report the deviation. The common case is a static creation behavior
whose design document output is an event rather than the block it creates
(`QDoc.create(command, documentNumber)` outputting `QDocCreated`): it
returns the new aggregate, which records the event for the application
service to take ([building blocks](building-blocks.md#domain-events)). Ask
the user first when the closest signature changes what a caller can do.

## The public surface

The scanner turns every public method of an annotated type into a
behavior. So an annotated type's public methods are its behaviors and
nothing else. What Java writes itself the scanner skips: record accessors,
`equals`, `hashCode`, `toString`, and an enum's `values` and `valueOf`.

- Accessors of an aggregate or an entity are package-private. Its tests sit
  in the same package and read them; other code asks through a behavior.
- A helper another type calls (`pullEvents`, `newId`) is package-private,
  and its caller lives in the same package.
- A helper that must be public to be reached from another package is a
  behavior the design document is missing. Ask the user.
- Constructors are not behaviors. A record's canonical constructor is
  public; a class's constructor is package-private or private when a static
  factory creates it.

## Rules

A rule is enforced in the element it is attached to:

| `ruleType`     | Where it lives                                                                                  |
| -------------- | ----------------------------------------------------------------------------------------------- |
| `Structure`    | the value object's compact constructor, or the closed set of an enum                            |
| `Consistency`  | the aggregate or entity: checked by every behavior that could break it, and on creation         |
| `Computation`  | a pure method of a value object or a domain service, exact in its units, precision and rounding |
| `State change` | a guard at the start of the behavior it gates                                                   |

A rule attached to an application service's behavior is either orchestration
(an authorization check through an outgoing port, saving and
publishing in one transaction), which the application service does, or a
domain invariant, which the domain enforces and the application service only
triggers. A broken rule throws the exception named after it
([building blocks](building-blocks.md#rejections-and-exceptions)).

A technical constraint stated in a description (a timeout, a latency) is
not domain code. Leave it to the adapters and report it.

## Modified and removed elements

- **Modified**: only the fields with `"changed": true` change. A new
  definition replaces the Javadoc; a rule or scenario is added, changed or
  removed in the code and its tests. An added or removed relation adds or
  removes a field, a parameter, a return type or a supertype of its
  `from`. A modified `has_state`, `has_input` or `has_output` keeps its
  name and changes its type, its cardinality or, for an input, its
  position; a modified `behavior_invokes_behavior` changes the order of
  the calls. A changed `extends` is one removed and one added.
- **Removed**: delete the type or the method, every use of it, and the
  tests of its scenarios. A removed building block takes its behaviors
  with it.
- **Renamed**: a removal and an addition. Rename the type or the method,
  its file and its tests, and every reference to it.
