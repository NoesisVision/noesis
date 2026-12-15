# Design: projecting the code model onto the system model

The second stage of the scanner. The first stage (one per language, the
Roslyn parser for C#) writes the **code model**: declarations, edges and
stubs, see [`docs/arch/code-model.md`](../arch/code-model.md).
This stage reads that model and writes the **system model** the server keeps
in `.noesis/graph/system-models/`: modules, building blocks, behaviors,
layers, libraries, deployable units and one list of the relations between
them, see `server/backend/src/app/system-model/system-model.ts`. It runs in the
TypeScript server, once for every language, and knows a language only through
its **annotation vocabulary**: which annotation types mean what, which
platform types are the model's primitives, which are collections.

Between the two runs the **code normalizer**
(`server/backend/src/app/scanners/code-normalizer/`). It writes into the code
model, as `HOLDS` edges, what each type holds (R15.2 to R15.4), the members
its state is read from; as `EXPOSES_STATE`
edges, which method a held member is read through, so that a getter is one
with its field (R5.7, R5.8); and, as the manifest's `platformTypes`, what
each platform type is (R7.1 to R7.3). This stage therefore reads held
members and platform types the same way for every language.

After it runs the **metadata reader**
(`server/backend/src/app/scanners/metadata-reader/`). It reads the
annotations by the vocabulary of the language (section 2) and writes what
they say into each file as `metadata`: the roles of each node and of the
artifact, the definition, and the marks (exclusion, layer, not the source of
truth). This stage reads the metadata, not the annotations.

This document states the rules of the system model builder. Section 12 records the
decisions taken on the first draft, section 13 the implementation. The old
.NET scanner (`Noesis-old/Sources/Scanner/Scanner/Analysis/Domain`) is the
source of the general rules on generics and invocations; it is not followed
where a decision in section 12 says otherwise (annotation inheritance).
Sections 16 to 18 hold the rules of layers (R13), libraries and deployable
units (R14) and what a block holds (R15).

## 1. Inputs and output

| Input                         | Where from                                                                                                                                                                                                           |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ParseManifest` + model files | The first stage's output directory; the manifest lists the files in dependency order and names the language                                                                                                          |
| Annotation vocabulary         | One per language, in code (section 2); chosen by the manifest's `language`                                                                                                                                           |
| `.noesis/settings.json`       | In the repository: `parser` (which parser reads the repository, by `language`, with its settings: the `java` parser's `command`), `engine` (the Java presets' engine), `namespacePartsToSkip`, `namespacesToExclude` |
| Clock, repository name        | From the scanner adapter, as today                                                                                                                                                                                   |

Output: the `modules`, `buildingBlocks`, `behaviors`, `layers`,
`libraries`, `deployableUnits` and `relations` of one `SystemModel`, plus
diagnostics. An element carries only what is its
own; what a module holds, a block's state, supertypes and behaviors, and a
behavior's inputs, output and calls are relations. The stage is a pure function of its inputs;
the adapter around it mints the id, stamps the time, reads the files and logs
the diagnostics.

## 2. The annotation vocabulary

The metadata reader reads annotations by the **id of their type**
(`Annotation.type` is a `named` `TypeRef` whose `type` is a node or stub id)
and their **arguments by parameter name** (`name`, `markdownText`). A
vocabulary (`metadata-reader/vocabulary.ts`) maps annotation ids to the
pieces of metadata below; everything the stage does with an annotation goes
through the metadata, so Java's `vision.noesis.annotations` is a second
table, not a second builder.

| Piece                 | Meaning                                                                                                                 | C# (`NoesisVision.Annotations`, `noesis-dotnet-vocabulary.ts`)                                                                                                                                                                                                                                                |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `buildingBlock` role  | The type is a building block of the given `BuildingBlockKind`; `name` overrides its name                                | In `Logical`: `Aggregate`, `Entity`, `ValueObject`, `DomainService`, `ApplicationService`, `Repository`, `Factory`, `Gateway`, `Provider`, `Publisher`, `InAdapter`, `OutAdapter`, `TechnicalService`, `Command`, `Query`, `Event`, `Dto`, each the kind of its name (`value_object`, `in_adapter`, `dto`, …) |
| `behavior` role       | The method is a behavior; `name` overrides its name. Written on a delegate type too, where the builder drops it (R9.11) | `Logical.Behavior`                                                                                                                                                                                                                                                                                            |
| `library` role        | The artifact is a library; `name` overrides its name (R14)                                                              | `[assembly: Logical.Library]`                                                                                                                                                                                                                                                                                 |
| `deployableUnit` role | The artifact is a deployable unit; `name` overrides its name (R14)                                                      | `[assembly: Infrastructure.DeployableUnit]`                                                                                                                                                                                                                                                                   |
| `definition`          | The element's definition, Markdown                                                                                      | `Logical.Definition` (`markdownText`)                                                                                                                                                                                                                                                                         |
| `excluded`            | The scan leaves the element out (R3.6 to R3.12)                                                                         | `ExcludeFromScan`, with `ApplyOnNamespace`                                                                                                                                                                                                                                                                    |
| `layer`               | The layer of the type, of its namespace or of the artifact (R13)                                                        | `Logical.Layer` (`name`), with `ApplyOnNamespace`                                                                                                                                                                                                                                                             |
| `sourceOfTruth`       | `false`: the data is a copy (R5.10)                                                                                     | `Logical.IsNotSourceOfTruth`                                                                                                                                                                                                                                                                                  |
| ignored               | Read for nothing                                                                                                        | Every other annotation, of the package (`ConnectsTo`, `Tag`, …) or not                                                                                                                                                                                                                                        |

An argument whose literal is `null` (an attribute's optional parameter left
out, which Roslyn reports as `null`) counts as absent.

The Java vocabulary (`vision.noesis.annotations`, in
`metadata-reader/noesis-java-vocabulary.ts`): `AggregateRoot` → aggregate,
`DomainEntity` → entity, `ValueObject` and `Identifier` → value_object,
`DomainService`, `ApplicationService`, `Repository`, `Factory` as named,
`ExternalIntegration` → gateway, the messages `Command` → command, `Query` →
query, `Event` → event; `CommandHandler`, `QueryHandler` and `EventHandler`
are plain `behavior` roles, which carry no argument. `Adapter` is no block:
its direction is an argument. The Java library has no `Dto` annotation, so a
Java scan builds no `dto` block. It has no definition, library,
deployable unit, exclusion, layer or source-of-truth annotation, so a Java
scan builds no layer, library or deployable unit, excludes nothing and marks
no state a copy.

Two more facts differ by language and are no part of the vocabulary:

- the **platform types**, written by the code normalizer as the manifest's
  `platformTypes` (`dotnet-types.ts`, `jvm-types.ts`): the primitives
  (section 7.2), the collections and the dictionaries (7.3), the wrappers
  the stage looks through and the optional wrappers (7.1);
- the **technical member names** never taken for behaviors (section 9.1), in
  the `LanguageProfile` of the language.

A vocabulary entry is matched on the annotation type's id alone. The
annotation package's own inheritance is not consulted: the table lists
every concrete attribute.

## 3. Scope: what is in the model

- **R3.2 Excluded namespace.** A `namespacesToExclude` pattern of
  `.noesis/settings.json` drops the namespace and everything in it, for
  every artifact. The settings are one of two exclusions; the other is the
  exclusion annotation, R3.6 to R3.12.
- **R3.4 Generated members** (`origin: generated`) are never behaviors or
  state. A generated getter is still one with the field it reads (R5.8).
- **R3.5 Stubs** are never elements: an external type has no annotations the
  stage could read. A stub takes part only in type resolution (section 7).
- **R3.6 Excluded element.** The exclusion annotation (`[ExcludeFromScan]`)
  on a type leaves out the type with everything it declares: it is no
  block, its methods are no behaviors, it has no state,
  no relation names it, and it makes no module it alone would make. A type
  nested in an excluded type is excluded too, at any depth. On a method,
  property or field the annotation leaves out that member: no behavior, no
  state, without a diagnostic. Exclusion is not inherited:
  a block that derives from an excluded type is kept, and has no `extends`
  to it.
- **R3.7 Excluded namespace by annotation.** With `ApplyOnNamespace = true`
  on a top-level type, the annotation excludes the type, its namespace and
  every namespace below it (`Sales.Hidden` reaches `Sales.Hidden.Below`,
  not `Sales.HiddenSibling`), in the artifact that declares the type only:
  the same namespace in another artifact is kept. On a nested type the
  annotation is ignored whole, with a warning: it excludes neither a
  namespace nor the nested type. A marker in the global namespace reaches
  nothing, not even its own type, and is reported.
- **R3.8 Excluded artifact.** The annotation on the artifact
  (`[assembly: ExcludeFromScan]`) excludes the whole project: every type it
  declares. The artifact is no library and no deployable unit and names no
  layer (R13, R14). The dependency walk of a deployable unit still passes
  through it, so a unit that references it still holds the modules of what
  the excluded artifact depends on (R14.7).
- **R3.9 An excluded element declares nothing.** No role, no layer (for
  itself or for its namespace), no definition and no copy mark is read off
  an excluded node. So the behavior name on an excluded interface method
  does not name the method that implements it, and a behavior name above an
  excluded override still reaches the override below it. `CodeIndex`
  applies this in one place: `rolesOf`, `layerOf`, `definitionOf` and
  `isSourceOfTruth` answer nothing for a node `isExcluded` says is left
  out; `markedRolesOf` is the raw question, asked only for the diagnostics
  of R3.12.
- **R3.10 Calls pass through.** The invocation walk (section 11) does not
  ask about exclusion. An excluded method is no behavior, so a call to it
  is a step (R11.2) and reaches the behaviors its body reaches. An excluded
  method that implements or overrides a member with a behavior still
  stands for that behavior: the calls in its body are that behavior's
  (R11.1), and a call to it is a call to that behavior. The calls of an
  excluded method no behavior reaches are attributed to nothing.
- **R3.11 Excluded parameter and return.** The annotation on a parameter of
  a behavior's signature leaves out its `has_input`; the other inputs keep
  the positions they have in the code (R9.6), and nothing is reported for
  the parameter's type. On the return (`[return: ExcludeFromScan]`) it
  leaves out the `has_output`. On a captured primary-constructor parameter it leaves out
  the member (R15.5). A C# positional record property is excluded
  through the primary-constructor parameter it is written as. An excluded
  overload is no candidate; the other overloads stay behaviors of their own
  (R9.3).
- **R3.12 Diagnostics of an exclusion.** A type with a `buildingBlock` role
  that an exclusion drops is reported at info, with what excludes it:
  `<type> is marked excluded from the scan; dropped`,
  `<type> is in <outer type>, which is excluded from the scan; dropped`, or
  `<type> is in a namespace <marker type> excludes from the scan; dropped`.
  An excluded artifact gets one line for all the blocks it marks, sourced at
  its directory:
  `<artifact> is excluded from the scan; the <n> building blocks it marks are dropped`
  (`the 1 building block it marks is dropped` for one).
  An exclusion that marks no block is silent, and so is a behavior role it
  silences. The global-namespace marker of R3.7:
  `<type> excludes the global namespace, which no exclusion reaches; ignored`.
  The nested marker of R3.7, at warning, unless another exclusion reaches
  the type:
  `<type>: ExcludeFromScan(ApplyOnNamespace) on a nested type is ignored`.
  A slot typed by an excluded block is a lost slot like any other, with the
  debug diagnostic of R5.3 or R9.6.

## 4. Building blocks

- **R4.1 Own annotation.** A type node of kind `class`, `struct`,
  `interface` or `enum` with a `buildingBlock` role is a building block of
  that type; a `trait` or a `typeAlias` is not. A `delegate` is never a
  building block and has no behavior, whatever annotation it carries: one
  with a `buildingBlock` role is dropped with an info diagnostic
  (`<type> is a delegate, which is no building block; dropped`), so a slot
  typed by it is a lost slot and a member typed by it is no state.
  An excluded delegate declares nothing and is not reported (R3.9). A C# 15
  union is a block like any other: the parser writes a `union` declaration
  as a `struct` with `csharp.union` in its `languageSpecific` bag, and a
  class the `[Union]` attribute marks keeps the kind `class` with the same
  flag; the builder does not read the flag. The kind of the type plays no
  part beyond that: an interface is a `value_object`, an `event` or a `dto`
  like a class. Which type kinds an annotation may be written on is for the
  annotation package and the compiler (`NoesisVision.Annotations` 0.2.3
  allows `Event`, `ValueObject` and `Dto` on an interface). Nothing is inherited: a type
  without its own annotation is no block, whatever it extends or implements
  (section 12, decision 3). Two `buildingBlock` roles on one type: the
  first wins, with a diagnostic. The copy mark (`IsNotSourceOfTruth`) is no
  block role.
- **R4.2 Name.** The `name` argument of the annotation when it is an
  `ElementName` (no `.`, no `|`, not blank), else the name from the code,
  with a diagnostic when an override was dropped. The name from the code is
  the node's `name` (`Repository` for ``Repository`1``) and, for a nested
  type, the code names of the enclosing types first, separated by spaces:
  `Order.Repository` is `Order Repository`, `Order.Item.Detail` is
  `Order Item Detail`. An annotation name replaces the whole composed name.
- **R4.3 Identity.** `building_block|<module path>.<name>`, the module
  being that of the type's namespace (section 6), the namespace of the
  outermost enclosing type for a nested one. Two types that resolve to one
  id keep the first in scan order (manifest order of artifacts, then node
  order) and drop the rest with a diagnostic. The manifest order is the
  parser's and stable from run to run: for C#, fewest transitive project
  references first, then project name, then the project file's path relative
  to the repository root (`docs/arch/code-model.md`).
- **R4.4 `extends`.** One `extends` relation from the block to each block
  among the types the node directly `EXTENDS` or `IMPLEMENTS` (one hop,
  type arguments ignored: `IRepository<Order>` is the block `IRepository`),
  never to itself.
- **R4.5 Definition.** The node's `definition` in the metadata, else the
  node's `documentation`, else null.
- **R4.6 Source.** The node's first location: its `file` as `path`, and
  `startLine` and `endLine` from its span. A line below 1 is null, and so
  is an end before the start. A node with no location has `path: ''` and
  both lines null.
- **R4.7 Rules and scenarios** are no part of a block: they are elements
  of their own (section 14).

## 5. State of a building block

A piece of state is one `has_state` relation from the block: `name`, `to`
the block or primitive its type resolves to, `cardinality` (R5.4) and
`sourceOfTruth` (R5.10).

- **R5.1 Candidates.** What the block holds (R15.2 to R15.5), whatever the
  kind of the block: its fields, its properties and, in C#, its captured
  primary-constructor parameters, of any visibility. The type of a member
  decides whether it is state (R5.9). A static member is a candidate exactly like an instance one:
  `static` says how the code reaches the data, not what the data is, so a
  well-known instance of the block itself (`Money.Zero`) is state. Not a
  candidate: a generated member, an event (accessors `add`/`remove`), an
  indexer (`parameters` not empty), an enum member, a constant
  (`constantValue` not null), an excluded member (R3.6, R3.11), a member of
  a base type.
- **R5.2 One name, one member.** A property and the field or the captured
  parameter it exposes are one member, named after the property (R15.3):
  `_total` and `Total` of one type are one piece of state. Of two members of
  one name the first in the code is kept.
- **R5.3 Type.** The member's `type` gives `to`, resolved as R15.6 says:
  through the collections and wrappers of the platform only. A member whose
  type resolves to nothing is left out (a `Data` interface, a
  `Func<…, …>`, a technical type, a generic type of the code). When its
  holder is a data block that is a diagnostic at debug level,
  `<member>: its type has no word in the system model; left out`
  (`parameter <name>` for a captured parameter); a block that does work is
  told nothing, since most of what it holds has no word in the model. A
  member whose name is no `ElementName` is left out with a debug diagnostic:
  `<member>: the state member name "<name>" is no element name; left out`.
- **R5.4 Cardinality.** `*` when the type is a collection (R7.3), whether
  or not it may be empty; else `0..1` when the type reference is
  `nullable` or an optional wrapper (`Nullable<T>`, Java's `Optional<T>`)
  wraps it; else `1`.
- **R5.5 Order.** Members are read by source location (file, line), then
  by name, which decides R5.2 between two fields; the relations are written
  in the order of R10.1. The name is the key, so two members cannot share
  one.
- **R5.6 No definition.** A `has_state` carries none, so the member's
  `documentation` is not read: what a piece of state means is the
  definition of the block or primitive it points at.
- **R5.7 Record components.** A field the parser marks
  `java.isRecordComponent` is a field like any other, so it is held (R15.2).
  The accessor the parser marks the same way reads it: the two are one, and
  the accessor is not a behavior (R9.1). A C# positional record needs no
  such rule: its components are properties.
- **R5.8 Fields and their getters.** In Java (the manifest's language) every
  field is a member once, whatever its visibility and with or without a
  getter. A getter is one with its field, so it is not a behavior (R9.1)
  unless a `behavior` role says it is: a method that is `public`, takes no
  parameters, and is named `getX` for the field `x`, `isX` when the field is
  a `boolean` or `Boolean`, or `x` itself (Lombok's fluent accessors, and a
  hand-written `isActive()` for the field `isActive`). The getter returns
  the field's type as R15.3 says two types are the same: nullability and
  the collection of the platform aside, and as many of it, so
  `Collection<Money> getLines()` reads `List<Money> lines`, while
  `String getTotal()` reads no `long total` and `Money getLast()` no
  `List<Money> last`. It may be declared or generated (Lombok's `@Value`,
  `@Data`, `@Getter`). Static and instance are treated the same: a getter
  folds into a field of its own staticness, a static getter into a static
  field, and never across. A constant and a generated field have no
  getter folded into them. Getters are looked up on the type itself, not
  inherited, and only by these names. The normalizer writes each pair as an
  `EXPOSES_STATE` edge from the type to the field, `through` the getter; a
  C# getter method is no reader, since a C# property is the member itself.
- **R5.9 The target decides.** The block kinds are split in two by
  `BUILDING_BLOCK_PURPOSES`, the map beside `BuildingBlockKind` in
  `system-model.ts`, which has to name every kind. A **data block** holds
  data: `aggregate`, `entity`, `value_object`, `command`, `event`, `query`,
  `dto`. Every other kind **does work**: `domain_service`, `application_service`,
  `repository`, `factory`, `gateway`, `provider`, `publisher`, `in_adapter`,
  `out_adapter`, `technical_service`. The split says nothing of the holder:
  a block of either purpose has state. It says what a held member is: one
  whose type resolves to a data block or a primitive is state
  (`has_state`); one whose type resolves to a block that does work gives no
  relation and no diagnostic (D23 of
  `examples/ecommerce-dotnet/Sales/Sales.Specs/PRODUCTION-READINESS.md`; it gave
  `has_collaborator`, R15, before). So `has_state` goes from any block to a
  data block or a primitive, and the private `TimeSpan` of a handler is its
  state. `memberRelationsOf` writes it; it asks `BlockKinds` (`isData`,
  `isWorker`).
- **R5.10 Source of truth.** `sourceOfTruth` is `true` unless the copy mark
  (`[IsNotSourceOfTruth]`) is on the member or on the type that declares
  it; then it is `false`, for the state of a block of any kind. The mark
  is never inherited: a type deriving from
  a marked type owns its state. In C# the mark aimed at the backing field
  of an auto-property (`[field: IsNotSourceOfTruth]`) is not read. The
  schema gives the field the default `true`, so a system model saved
  without it still parses.
- **R5.11 Designs.** A design document does not carry `sourceOfTruth`: its
  `has_state` leaves the field out (`design-doc.ts`). The frontend overlay
  of a design on a system model keeps the model's value on a state the
  design modifies and sets `true` on a state it adds.

## 6. Modules

- **R6.1 Namespace to module path.** A namespace's dotted name goes through
  `.noesis/settings.json` as today: an excluded pattern drops it and everything
  it contains (R3.2); the `namespacePartsToSkip` sequences are removed
  wherever they occur. What is left is the module path; a namespace that is
  left with nothing, and the global namespace, map to no module, and the
  blocks declared there are dropped with a diagnostic (a block needs a
  module).
- **R6.2 Which modules exist.** A module for every prefix of the module
  path of every building block: nothing for a namespace that holds no block
  directly or below. `Sales.Orders.Order` makes `module|Sales` and
  `module|Sales.Orders`.
- **R6.3 Name.** The last segment of the path. No annotation renames a
  module or skips a level of the hierarchy.
- **R6.4 Source.** The first location of the first namespace node (scan
  order) whose name maps to the module's path, as R4.6.
  A module path that no namespace node maps to (a prefix created only by
  skipping) takes the directory of the nearest descendant module's file,
  `startLine` and `endLine` null, as the Java parser does today.
- **R6.5 `definition`**: null; the annotation package has no definition
  for a namespace.
- **R6.6 Containment.** A `module_contains_module` relation from each
  module to every module one level below it, and a `module_contains_block`
  from each block's module to the block. They repeat what the ids say, so
  the relations list is complete.

## 7. Resolving a type reference

A `TypeRef` resolves to a `TypeId` (a block id or a `primitive|…`) with
a cardinality (`1`, `0..1` or `*`, R5.4), or to nothing. The type is never
a wrapper: a collection is said by `*`. The rules apply in this order; the
first that fits decides.

- **R7.1 Transparent wrappers.** A `named` reference to `Task<T>`,
  `ValueTask<T>`, `Lazy<T>` or `Func<T>` resolves as `T` (in Java
  `CompletableFuture<T>`, `CompletionStage<T>`, `Future<T>` and
  `Supplier<T>`); to `Nullable<T>` (Java's `Optional<T>`) as `T`, made
  `0..1`. `Lazy<T>`, `Func<T>` and `Supplier<T>` give one value when asked,
  so the value's type is what the member holds. A non-generic
  `Task`/`ValueTask`, `void` and `dynamic` resolve to nothing.
- **R7.2 Primitives.** A `primitive` reference by name (`bool` → boolean;
  `byte`, `sbyte`, `short`, `ushort`, `int`, `uint`, `long`, `ulong`,
  `nint`, `nuint` → integer; `float`, `double`, `decimal` → decimal;
  `string`, `char` → string; `object` → nothing), and a `named` reference to
  a platform type by id: `System.Guid` → uuid; `System.DateTime`,
  `System.DateTimeOffset`, `NodaTime.Instant`, `NodaTime.ZonedDateTime`,
  `NodaTime.LocalDateTime`, `NodaTime.OffsetDateTime` → datetime;
  `System.DateOnly`, `NodaTime.LocalDate` → date; `System.TimeSpan`,
  `NodaTime.Duration`, `NodaTime.Period` → duration.
- **R7.3 Collections.** An `array` resolves to its element, `*`. A
  `named` reference to a collection type of the vocabulary
  (`IEnumerable<T>`, `ICollection<T>`, `IList<T>`, `IReadOnlyCollection<T>`,
  `IReadOnlyList<T>`, `ISet<T>`, `IReadOnlySet<T>`, `List<T>`,
  `HashSet<T>`, `SortedSet<T>`, `Queue<T>`, `Stack<T>`, `LinkedList<T>`,
  `IAsyncEnumerable<T>`, `IQueryable<T>`, `ImmutableArray<T>`,
  `ImmutableList<T>`, `IImmutableList<T>`, `ImmutableHashSet<T>`,
  `IImmutableSet<T>`, `Span<T>`, `ReadOnlySpan<T>`, `Memory<T>`,
  `ReadOnlyMemory<T>`) resolves to its element argument, `*`, whether or
  not it may be empty: the code does not say. A collection of collections
  (`List<List<Order>>`, `Order[][]`) resolves to its innermost element,
  `*`, with an info diagnostic. An element that resolves to nothing makes
  the whole reference resolve to nothing. A dictionary (`IDictionary<K,V>`,
  `IReadOnlyDictionary<K,V>`, `Dictionary<K,V>`,
  `ImmutableDictionary<K,V>`) is a collection of key-value pairs, which a
  `TypeId` cannot express; it resolves to nothing, with a diagnostic, until
  the contract has a pair (section 12, decision 7).
- **R7.4 Building blocks.** A `named` reference whose `type` id, looked up
  from the referencing artifact (section 8), is a building block resolves to
  that block, whatever its type arguments (`IRepository<Order>` is
  `IRepository`).
- **R7.5 Type parameters.** A `typeParameter` reference resolves through the
  `type` constraints of the parameter it names (found on the owner node by
  ordinal): when exactly one constraint resolves, that is the result
  (`T : Entity`), else nothing. The old scanner followed constraints the
  same way.
- **R7.6 Looking through an unmapped generic.** A `named` reference to a
  type that is no block, no collection and no wrapper, but has type
  arguments, resolves as its arguments do when exactly one of them resolves
  (`Result<Order>`, `Maybe<Money>`, `Page<Offer>`); with none or several
  (`Func<decimal, decimal>`, `KeyValuePair<ClientId, Money>`) it resolves to
  nothing. This generalises the old scanner's walk over generic arguments to
  the one slot the model offers. Inputs and outputs use this rule; what a
  block holds does not (R15.6):
  `TypeResolver.resolve` takes the choice as its `lookThrough` argument,
  `anyGeneric` here and `platformTypes` there.
- **R7.7 Everything else** (`tuple`, `function`, `pointer`, `unresolved`, an
  unannotated enum, a stub that is no primitive) resolves to nothing.

## 8. Resolving ids across artifacts

Ids are unique within one artifact file. A reference from artifact A to id
X is looked up in A's own nodes, then in A's dependencies of kind `source`
in the manifest's order, each with its own dependencies after it, then in
A's stubs. The builder keeps one index per artifact and one global list of
blocks keyed by (artifact, node id), so two projects that both declare
`Sales.Domain.Order` are two candidates for one block id and R4.3 decides.
Namespaces merge by dotted name across artifacts: `N:Sales.Domain` in two
projects is one module.

## 9. Behaviors

- **R9.1 Candidates.** The method nodes a block `CONTAINS` with
  `methodKind: method` (constructors, static initialisers, destructors and
  operators are not behaviors), `public`, not generated, not excluded
  (R3.6), not a
  record component's accessor (R5.7) or a getter that is one with its field
  (R5.8), and not a technical member: `Equals`, `GetHashCode`,
  `GetType`, `ToString`, `Finalize`, `MemberwiseClone`, `Clone`,
  `Deconstruct`, `PrintMembers`, `CompareTo`. Static methods are
  candidates (`Money.Of`, `Order.Factory.NewWith`); interface members are
  public. A method with a `behavior` role is a candidate whatever its
  visibility and name.
- **R9.2 Name.** The `name` of a `behavior` role on the method, else on
  the member it `OVERRIDES` or `IMPLEMENTS_MEMBER`, nearest first (so the
  interface's `[Behavior("Place order")]` names the implementation's
  behavior too), when it is an `ElementName`; else the node's `name` for a
  method without overloads, and for an overload (R9.3) the node's `name`
  and the simple names of its parameter types: `ConfirmPrices(Offer, PriceChangesPolicy)`,
  `Place()` for the one without parameters. A simple name has no namespace
  and no enclosing type (`Order.Line` gives `Line`), keeps its type
  arguments (`ImmutableArray<ProductAmount>`), arrays (`Quote[]`) and a
  nullable `?`, and names a primitive as the language writes it (`int`).
- **R9.3 Identity.** `behavior|<block id path>.<name>`. A behavior is its
  method and nothing else (D21 of the BDD toolkit's guide): every candidate
  method is one, and two overloads of a method are two behaviors. A method
  without overloads keeps its name, so its id does not change. Two methods
  of a block that still get one name (two annotations with one text, two
  parameter types with one simple name) are reported: the first in node id
  order keeps the name, and each after it gets the first number after the
  name that no behavior of the block wants, `Add a line 2`:
  `<method>: another behavior of its block is named "<name>"; it is named "<name> 2"`.
  A simple name is the one a signature shows: type arguments, `?`, a type
  parameter's name, tuple elements, a type outside the scan by its stub or
  the last segment of its id. An overload name that is no `ElementName`
  gives way to the method's name, reported:
  `<method>: the overload name "<name>" is no element name; the method's name is used`.
  The block has one `exposes` relation to each of its behaviors.
- **R9.4 Type.** Removed: a behavior has no type; what it does is read
  from the `command`, `query` and `event` blocks it takes and gives back
  (`docs/plans/message-blocks.md`).
- **R9.5 Actors.** A behavior says nothing of who may call it. Actors and
  manual processes come from specs (section 14), not from annotations: no
  vocabulary has an actor role. Was the behavior's `visibility`; section 15.
- **R9.6 Input.** One `has_input` relation from the behavior per parameter
  of its signature (R9.15) whose type resolves (section 7): `name`, `to`,
  `cardinality` by R5.4, `0..1` too when the parameter is `optional` (has
  a default) and would otherwise be `1`, and `position`, the parameter's
  index in the signature counting from 1. A parameter whose type resolves
  to nothing is left out (`CancellationToken`, a `Func<…, …>`), with a debug
  diagnostic, and so is one whose name is no `ElementName` or repeats an
  earlier one; the others keep their positions, so a left-out parameter
  leaves a gap. An excluded parameter is left out the same way, without a
  diagnostic (R3.11).
- **R9.7 Output.** The return type of its signature (R9.15) resolved through R7.1 first: nothing for
  `void`, `Task`, `ValueTask`; else one `has_output` relation named
  `result` when the type resolves, with `to` and `cardinality` as for an
  input; else none. None for an excluded return (R3.11).
- **R9.8 Definition.** The `definition` of the method in the metadata, else
  its `documentation`, else null. An overload's are not read: it is another
  behavior.
- **R9.9 Scenarios** are elements of their own (section 14), not read from annotations.
- **R9.10 Source.** The method's first location, as R4.6.
- **R9.11 A `behavior` role on a method of a type that is no block** has no
  home (`BehaviorId` needs a block) and is dropped with a diagnostic:
  `<method> is marked a behavior but its type is no building block; dropped`.
  So is one on a delegate type, which is never a block (R4.1):
  `<type> is marked a behavior but is no building block; dropped`. A
  delegate that carries both a block annotation and a behavior annotation
  gets both lines. A method
  of an interface that is a block is a behavior like any other. A role that
  an exclusion silences is not reported (R3.12).
- **R9.15 A behavior that returns its work.** A public static method of an
  `application_service` block whose return type is a delegate takes and
  gives what the delegate does (D17 of the BDD toolkit's guide): its
  signature is the delegate's `Invoke`, with the type arguments of the
  returned type put in for the type parameters of the delegate, so
  `UseCase<PlaceOrder, OrderPlaced>` gives the input `input` at position 1
  to `PlaceOrder` and the output `OrderPlaced` (`Task<T>` unwrapped as
  always). The method's own parameters are the behavior's dependencies and
  give no relation, and an exclusion on one of them means nothing; an
  exclusion on a parameter or the return of the delegate counts as on a
  method's (R3.11), also when the delegate's artifact is excluded. A
  delegate of the scan has its `delegateSignature`; one outside it is known
  only when the language profile knows it by id (C#: `UseCase` of the tech
  toolkit); any other, a `Func<…>` say, gives the behavior no input and no
  output:
  `<method>: returns the delegate <type>, which is not in the scan; the behavior has no inputs or output`.
  A static method of another kind of block, or one that returns no
  delegate, keeps its own signature, and so does a method that is not
  static. The calls in the body of the returned
  lambda are the method's (R11.1): the parser attributes a lambda to the
  member around it.

## 10. Order, determinism, diagnostics

- **R10.1** `modules`, `buildingBlocks`, `behaviors`, `rules`,
  `scenarios`, `actors`, `manualProcesses`, `layers`,
  `libraries` and `deployableUnits` are sorted by id
  (code unit order). `relations` are sorted by kind,
  holder (`from`), `position`, target (`to`), `name`, then `order`, so a
  signature reads in its order. Two builds from one code model give one
  output.
- **R10.2** Every drop and every fallback above is a diagnostic: the stage
  returns them beside the model (`{ model, diagnostics }`), the scanner
  reports them through the `ScanLog` port (`warning` for an annotation
  written where it cannot count, `ApplyOnNamespace` on a nested type, R3.7
  and R13.2; `info` for a dropped or ignored element, annotation or
  override; `debug` for something the model has no word for: a member whose
  type resolves to nothing, a library with no block; in severity, warning is above info, info above debug), and nothing
  is written into the
  system model, which has no slot for them. A diagnostic about a node is
  sourced at the node's first location; one about an artifact at the
  artifact's directory (R14.4).

## 11. Relations derived from invocations

The old scanner derived three relations between elements:

| Old relation                     | How it was found                                                                                                                                                                                                                                                            | Home in the system model                                                                                          |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `DomainObject.UsesObject`        | The types of a type's fields and properties, generic arguments walked, arrays unwrapped; the source is the type and every base type and interface that is a domain object                                                                                                   | `has_state` relations (sections 5, 7)                                                                             |
| `DomainBehavior.UsesObject`      | The parameter, return and constraint types of the behavior's method, and of every method it calls                                                                                                                                                                           | `has_input` and `has_output` (section 9) for the method's own signature; the called methods' signatures have none |
| `DomainBehavior.InvokesBehavior` | From a method call: the caller resolved to its behaviors (the method, its base methods and the interface members it implements), the callee to a behavior; a callee that is no behavior is walked through its own outgoing calls, transitively, until behaviors are reached | `behavior_invokes_behavior` relations (R11.1 to R11.4)                                                            |

- **R11.1 Source of a call.** An `INVOKES` edge whose `from` is a method
  is attributed to the behaviors of that method: the behavior the method
  is, and the behaviors of every member it
  `OVERRIDES` or `IMPLEMENTS_MEMBER`, transitively (so a call inside
  `SqlOrderRepository.Save`, which is no block, counts for the interface
  behavior `Order Repository.Save`). A call from a property or field
  initialiser is attributed to nothing.
- **R11.2 Target of a call.** The behaviors of the invoked method, found
  the same way (the method's own, then those of the members it overrides or
  implements). When it has none, the invoked method is a step: its own
  `INVOKES` edges are followed, each method visited once per walk, until
  methods with behaviors are reached. Steps may cross blocks and
  artifacts; the walk stops at stubs, at constructors
  and at methods with no outgoing calls.
- **R11.3 Shape.** One `behavior_invokes_behavior` relation from the
  behavior to each behavior its calls reach, never to itself, with
  `order`, counting from 1. The calls attributed to the behavior, from all
  its methods (the method and its implementations) together, are read in the order
  of their sites (file, line, column), and each target is numbered at its
  first call; a later call of a numbered target adds nothing. A call that
  reaches several behaviors, through a method that is no behavior (R11.2)
  or a member several behaviors stand for, numbers them at that call's
  site, in id order.
- **R11.4 Creation.** `INVOKES` of a constructor is a use of the created
  block, not a call of a behavior; the system model has no slot for it.
- **R11.5 Exclusion.** The walk asks nothing about exclusion: R3.10.
- **R11.6 Delegates.** A call of a delegate value is no `INVOKES` edge in
  the C# code model, so it reaches nothing; a delegate has no behavior to
  reach (R4.1).

## 12. Decisions

Taken on the first draft of this document; the rules above are written to
them.

1. **Invocations** are in the system model: a `behavior_invokes_behavior`
   relation per behavior called, with its `order`, filled by section 11.
2. **Messages are blocks of their own.** `Command`, `Query` and `Event`
   become `command`, `query` and `event` blocks
   (`docs/plans/message-blocks.md`; first written as "messages are value
   objects").
3. **No annotation inheritance.** Every block is annotated itself. The old
   scanner's walk over base types and interfaces is not implemented.
4. **Public methods only** are behaviors.
5. **Members of any visibility** are state (first written as "public
   members only are state"): what a block holds is state when it is a data
   block or a primitive (R5.9). A block that does work was a collaborator
   (R15) until D23 withdrew it. In Java a getter is one with the
   field it reads (R5.8), since Java state sits behind getters, often
   Lombok's.
6. **A behavior has no type** (`docs/plans/message-blocks.md`; first
   written as "the behavior type comes from the annotation", with
   `Command` as the default). What it does is read from its messages.
7. **Dictionaries are collections of key-value pairs.** The contract cannot
   say so (a slot's `to` is one block or primitive, its cardinality how
   many); until it can, a dictionary resolves to nothing. Open: a pair type
   (a key and a value) a slot can point at.
8. **Looking through unmapped generics** (R7.6) stays.
9. **Scenarios** were mapped by title only, from a `Scenario` annotation;
   since step 2 of the new model (section 14) they are elements of their
   own, and the annotation is not read.
10. **Assembly annotations** are read for four things: a library, a
    deployable unit, a layer and an exclusion (R14, R13.3, R3.8). No
    annotation names or renames a module.
11. **Running the first stage.** The C# adapter runs `noesis-parse-csharp`
    from `PATH` into the session directory and projects its output.
    The server's unit tests project a committed code model of an annotated
    fixture solution, so they need no .NET; an end-to-end test scans
    the same fixture solution with the real tool and measures both stages
    against a time budget, so a performance regression fails there.
12. **Nested types** take their enclosing types' names into their own
    (R4.2).
13. **Namespace-wide annotations** (`ApplyOnNamespace = true`) are read
    for a layer (R13.2) and for an exclusion (R3.7), on a top-level type,
    within the artifact that declares it. C# cannot put an attribute on a
    namespace, so the flag on a type is how the package marks one. On a
    nested type the annotation is ignored whole, with a warning.
14. **Data and work.** The target decides: what a block of any kind holds
    of data blocks and primitives is its state (R5.9); what it holds of
    blocks that do work was its collaborators (R15), and gives no relation
    since D23. A static member counts like an instance one. State went from data blocks only for a
    while; a handler's private settings and a repository's cache were then
    in no relation.
15. **Libraries and deployable units come from annotations alone** (R14):
    an artifact without the annotation is neither, executable or not.
16. **Delegates are no building blocks** (R4.1), whatever annotation they
    carry. They were blocks with one behavior for a while (R9.12 to R9.14,
    removed).

## 13. Implementation

**Where.** `server/backend/src/app/scanners/system-model-builder/`: the
system model builder, pure functions over the two contracts, in the app layer
because they are domain logic every parser's code model goes through.

| Folder       | What                                                                                                  |
| ------------ | ----------------------------------------------------------------------------------------------------- |
| `shared/`    | Diagnostics, ordering, source locations, the module id, `NamespaceConfig` (R6.1)                      |
| `code/`      | `CodeIndex`: per-artifact lookup of nodes and edges, cross-artifact resolution (section 8), exclusion |
| `languages/` | The `LanguageProfile` of each language: its technical member names                                    |
| `queries/`   | `TypeResolver` (section 7), `InvocationGraph` (section 11), `heldMembersOf`, `LayerPlacement`         |
| `builders/`  | One function per element kind and per relation kind                                                   |

`system-model-builder.ts` at the root is `SystemModelBuilder`, which calls
the builders. [`docs/arch/system-model-builder.md`](../arch/system-model-builder.md)
describes the abstractions and their dependencies. The annotation
vocabularies are in `metadata-reader/`, the holding and reader idioms and
the platform type tables in `code-normalizer/`.

The scan itself is domain logic too: `Scanner`
(`app/scanners/scanner.ts`) takes a `CodeParser`
(`app/scanners/code-parsers/code-parser.ts`) and a `SystemModelBuilder`, runs the parser,
then `normalizeCode` and `readMetadata` over what it read, builds the system
model of the result, reports the diagnostics through the
`ScanLog` port and returns the `SystemModel`. The adapters are only parsers:
`CSharpParser` and `JavaParser` (`adapters/out/scanners/code-parsers/`) run their
tool, and read and validate the files it wrote with the `code-model.ts` schemas.

**Tests.** `server/backend/test/unit/system-model-builder.spec.ts`: one
`describe` per group of rules (sections 2 to 11, then `12`, `13`, `14` and
`collaborators`); the tests of R3.6 onwards, R13, R14 and R15 are named
by what they pin, not by rule number. They run over a small builder that
makes a `CodeModelFile` in a few lines. `test/unit/csharp-parser.spec.ts`
reads the .NET parser's golden code model of the fixture solution under
`code-parsers/dotnet/test/fixtures/` (`CSharpSyntax/Projection` holds the
annotated types; `code-parsers/dotnet/test/Noesis.Parser.Tests/golden/` is
regenerated with `NOESIS_UPDATE_GOLDEN=1 dotnet test`) and checks the whole
chain without .NET. `test/e2e-toolchain/csharp-parser.e2e.spec.ts` builds the .NET
parser, scans the same fixture through `CSharpParser` and asserts the model
and the time each stage took. What the fixture is expected to give is data
in `test/support/csharp-fixture-expectations.ts`, shared by both: the
`behavior_invokes_behavior` relations of every chain, the modules, the
unions, the exclusions, the layers, the state and its copies, the
collaborators, the dropped delegates, the libraries and the units.

## 14. Rules, scenarios, manual processes and actors

Rules and scenarios stopped being values nested in modules, building blocks
and behaviors (step 2 of `new-system-model.md` on the
`feat/system-model-relations` branch). What changed, in short:

| Was                                                           | Is                                                                                               |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `rules` on modules, blocks, behaviors, `category`, `ruleType` | a `rules` list of its own, `kind` the one classification, `behavior_governs_rule` from behaviors |
| `scenarios` on blocks, behaviors, rules, from `[Scenario]`    | a `scenarios` list of its own, `scenario_illustrates_rule` to their rule                         |
| the `scenario` role                                           | no role                                                                                          |

Rules, scenarios, manual processes and actors come from the specs of the
BDD toolkit (`examples/ecommerce-dotnet/Sales/Sales.Specs/PRODUCTION-READINESS.md`,
section 3.4). The C# parser reads a spec's shape into the `specs` section of
a code model of schema 2 (`docs/arch/code-model.md`, section 11), every
reference a node id; the builder maps that section and reads no call chain.
The system model stays a projection of the code model alone.
`illustrates` was renamed `scenario_illustrates_rule` by D22 there.

- **R12.1 Source.** The `specs` of every artifact that is not excluded, in
  node id order whatever order a file lists them in. A file of schema 1
  (the Java parser's) has none, so a Java scan has no rules, scenarios,
  manual processes or actors. A field or test method that is excluded, by
  a mark or by a namespace of the settings (R3.2), declares nothing,
  reported at debug:
  `<node> is excluded from the scan; its <element> is dropped`.
  What names a declaration that gave no element says why, by a phrase
  after its node id: `which is excluded from the scan`, `which has no
  behavior`, `whose behavior is no behavior of the scan`, `whose name is no
  element name`, `which disagrees with the rule <id> declared before it`,
  or `which no spec of the scan declares`.
- **R12.2 Behavior of a spec.** A spec names a behavior by its method
  (D21): the node id is looked up from the spec's artifact, and the
  behavior is the one that method is (R9.3), so any number of declarations
  of one method find one behavior, and an overload finds its own. A method
  that is no behavior of the scan (excluded, of a type that is no block, or
  outside the scan) is reported once, at info:
  `<method> is named as a behavior by a spec but is no behavior of the scan; what names it is dropped`.
  A rule that names it is dropped with its scenarios (R12.4); a step that
  names it keeps its text and gives no relation (R12.8).
- **R12.3 Name.** The name the parser read: the identifier as a sentence,
  or the name the spec gives. A given name that is no `ElementName` gives
  way to the identifier as a sentence (`shared/sentence.ts`, a port of the
  toolkit's `Sentence.cs` checked against its `Sentence.cases.json`):
  `<node>: the <element> name "<given>" is no element name; "<name>" is used`.
  When the identifier gives none either, the element is dropped:
  `<node>: the <element> name "<given>" is no element name, nor is its identifier's; dropped`.
- **R12.4 Rule.** A field that declares a rule: `rule|<module of its
  behavior>.<name>`, its `kind`, `description` null, `source` the field.
  One `behavior_governs_rule` from its behavior. Two fields that give one
  id are one rule when they agree on kind and behavior; else the first in
  node id order wins and the other is dropped:
  `<node>: the rule <id> is declared before with another kind or behavior; dropped`.
  A rule the parser could not resolve a behavior for is dropped
  (`<node>: the rule has no behavior; dropped`; the parser reported why). A
  rule without a scenario stays, reported at its first field: `<rule id> has no scenario`.
- **R12.5 Manual process.** A field that declares one:
  `manual_process|<name>`, `source` the field. Two fields of one name are
  one process, at the first in node id order.
- **R12.6 Actor.** A field that declares one: `actor|<name>`, as R12.5.
- **R12.7 Scenario.** A test method that returns a scenario:
  `scenario|<path of what it illustrates>.<name>` (`ScenarioId.within`),
  `source` the method, its `steps` (kind and text; an `And` has the kind of
  its stage), its `examples` (the rows of a theory) and one
  `scenario_illustrates_rule` or `scenario_illustrates_manual_process`.
  Dropped, with a diagnostic: one whose rule or process is no element of
  the scan (`<node>: the scenario illustrates <node>, <why>; dropped`, the
  reason of R12.1), one with the id of a scenario before it in node id order, and
  one without steps. Examples that are no table (no column, no row, or a
  row not as long as the header) are left out and the scenario stays. A
  scenario method in an abstract class is one scenario (D15): the parser
  reads its declaration once.
- **R12.8 Steps of a process scenario.** A step that names a behavior gives
  `manual_process_invokes_behavior` from the process, and with an actor
  `actor_invokes_behavior` from the actor, each once for a pair however
  many steps and scenarios give it. A step whose actor is no actor of the
  scan invokes for the process alone, reported at the step:
  `<test>: the step "<text>" names the actor <node>, <why>; no actor invokes its behavior`.
  A step of a rule scenario gives no relation: the behavior of its `When`
  is the rule's.
- Not built: `process_governs_rule`, and anything about levels.

## 15. Actors and manual processes (November 2026)

A behavior no longer says who may call it
(`docs/plans/actors-and-manual-processes.md`). An actor and a manual
process are elements of their own: an actor invokes behaviors
(`actor_invokes_behavior`), and a manual process invokes behaviors
(`manual_process_invokes_behavior`) and is illustrated by scenarios
(`scenario_illustrates_manual_process`). What changed, in short:

| Was                                                 | Is                                                                 |
| --------------------------------------------------- | ------------------------------------------------------------------ |
| `ScannedBehavior.visibility`, `public` or `private` | gone, from the design document too                                 |
| actors as names in `visibility.actors`              | an `actors` list of its own, from specs (R12.6)                    |
| nothing                                             | a `manualProcesses` list, from specs (R12.5)                       |
| nothing                                             | `actor_invokes_behavior`, `manual_process_invokes_behavior`        |
| `governs` from a behavior                           | `behavior_governs_rule`, and `process_governs_rule` from a process |
| Java: an "Actors:" line in a Javadoc                | `@Actor("<name>")`, repeatable; the scan does not read it yet      |

The first version had `performs` (actor to process) and
`process_invokes_behavior` with an `order`. D5 and D6 of
`examples/ecommerce-dotnet/Sales/Sales.Specs/PRODUCTION-READINESS.md` replaced them: an
actor invokes behaviors itself, and a process's steps have no order.

## 16. Layers

The rules below are numbered R13, as the section of the spec that tests
them. A layer is attached to building blocks, not to modules. The query
`LayerPlacement` reads the layer annotations; `layersOf` writes the
`layers` and `layerRelationsOf` the `layer_contains_block` relations.

- **R13.1 Direct layer.** A layer annotation without `ApplyOnNamespace` on
  the block's own type, else on the nearest enclosing type that has one. A
  base type gives none.
- **R13.2 Namespace layer.** A layer annotation with
  `ApplyOnNamespace = true` on a top-level type names the layer of that
  type's namespace and of every namespace below it; the nearest namespace
  up the tree wins. On a nested type the annotation is ignored whole: it
  names a layer neither for a namespace nor for the nested type, its name
  is not checked, and it is reported at warning, unless an exclusion
  reaches the type:
  `<type>: Layer("<name>", ApplyOnNamespace) on a nested type is ignored`. It
  reaches the blocks of the artifact that declares the type only: each of
  two artifacts may name its own layer for a namespace both declare. The
  type that carries the annotation declares the namespace layer, not a
  direct one: it and its nested types take a direct layer above them first,
  else the namespace layer like any other type there.
- **R13.3 Artifact layer.** A layer annotation on the artifact
  (`[assembly: Layer("…")]`) is the layer of every block the artifact
  declares that no other level reaches.
- **R13.4 Precedence.** Direct, else namespace, else artifact: the first
  level that has a layer decides. A block that no level reaches is in no
  layer. Each block is in at most one layer.
- **R13.5 Conflicts.** Of several layer annotations on one type or one
  artifact, the metadata reader takes the first that names a layer. Two
  types that name different layers for one namespace in one artifact: the
  first in scan order wins and the other is ignored, with an info
  diagnostic
  (`<type> names the layer "<name>" for the namespace <namespace>, which has the layer "<first>" of <first type>, which came first; ignored`).
  The same layer named twice is no conflict.
- **R13.6 Invalid names.** A layer whose name is empty or blank is absent
  already in the metadata. One whose name is no `ElementName` (padded, or
  with `.` or `|`) counts as absent too, with an info diagnostic
  (`<type or artifact>: the layer name "<name>" is no element name (padded, or with '.' or '|'); ignored`),
  and the next level is looked at. A namespace layer named by a type in the
  global namespace reaches no block and is ignored, with an info diagnostic
  (`<type> names the layer "<name>" for the global namespace, which no layer reaches; ignored`).
  An excluded type or artifact names no layer (R3.9).
- **R13.7 One layer per name.** `layer|<name>`, whatever names it and in
  however many artifacts. A layer that reaches no block is not written. Its
  `definition` is null. Its `source` is where the first annotation that
  names it and takes effect is, in scan order: artifacts as the manifest
  lists them, in each the artifact's annotation before its types, types in
  node order. An annotation takes effect when its name is valid, it is not
  a namespace layer of the global namespace and it does not lose a
  namespace conflict; it need not reach a block itself. A type's annotation
  is sourced at the type's first location (R4.6); an artifact's at the
  artifact's directory (R14.4).

## 17. Libraries and deployable units

Numbered R14, as the section of the spec that tests them. Both come from
the artifact's roles in the metadata, through the shared step
`artifactElementsOf`; `librariesOf` and `deployableUnitsOf` add what each
holds.

- **R14.1 By annotation alone.** An artifact with the `library` role is a
  library, one with the `deployableUnit` role a deployable unit, one with
  both is both, and one with neither is neither, executable or not. Of two
  annotations of one kind on one artifact the first is read. An excluded
  artifact is neither (R3.8) and takes no id.
- **R14.2 Name.** The name the annotation gives when it is an
  `ArtifactName`, else the artifact's own name (the assembly name in C#).
  An annotation name that is no `ArtifactName` (empty, padded, or with
  `|`) gives way to the artifact's name, with an info diagnostic naming the
  role
  (`<artifact>: the library name "<name>" is no artifact name (empty, padded, or with '|'); the artifact's name is used`).
  When the artifact's own name is none either, the element is dropped
  (`<artifact>: its name "<name>" is no artifact name (empty, padded, or with '|'); the library is dropped`).
- **R14.3 Identity.** `library|<name>` and `deployable_unit|<name>`. Two
  artifacts with one id: the first in manifest order keeps it and the later
  is dropped, with an info diagnostic
  (`<artifact> has the id <id> of <first artifact>, which came first; dropped`).
- **R14.4 Source.** The directory of the artifact, `startLine` and
  `endLine` null (`artifactLocation`): the artifact's `rootDirectory` as
  the parser wrote it, `.` when that is the repository root (the parser
  wrote `''` or `.`), and the unknown path `''` when the parser gave none
  (`null`). Nothing is guessed from the files of the blocks. `definition`
  is null.
- **R14.5 Library.** One `library_contains_block` to each block a type of
  the artifact makes. A library with no block is not written, whether the
  artifact declares none, the settings drop them all, or its only block
  lost its id to an earlier one; a debug diagnostic says so
  (`<artifact>: library with no building block; not written`), and such a
  library takes no id.
- **R14.6 Deployable unit.** One `unit_contains_module` to each module of
  the blocks of the unit's own artifact and of every artifact in its
  transitive closure of `source` dependencies, and to every ancestor of
  those modules. A unit is written even when it holds no module.
- **R14.7 The closure.** It is `CodeIndex.withSourceDependenciesOf`: the
  artifact, then its `source` dependencies and theirs, each once. It passes
  through another unit (the modules of a unit a unit depends on are built
  into it), through a cycle, and through an excluded artifact, which
  contributes no block itself.

## 18. What a block holds

Numbered R15. This section first stated collaborators: a `has_collaborator`
relation from any block to a block that does work it holds. D23 of
`examples/ecommerce-dotnet/Sales/Sales.Specs/PRODUCTION-READINESS.md` withdrew the
relation: a member typed by a block that does work gives no relation and no
diagnostic. R15.1, R15.7 and R15.8 are withdrawn with it. The rest still
says what a block holds, which its state is read from (section 5):
`memberRelationsOf` writes `has_state` from `heldMembersOf`, one per member.

- **R15.1 Who and whom.** Withdrawn by D23.
- **R15.2 What a block holds.** The `HOLDS` edges of its type: the code
  normalizer writes one per field, per property and per captured
  primary-constructor parameter (`csharp.captured`) in C#, and one per
  field in Java. State is read from these members.
  Visibility plays no part, and a static member counts
  exactly like an instance one. The property of an interface and an
  abstract property count. A parameter of a primary constructor that is not
  captured, and a parameter of any other constructor, is held by nothing.
  Members of a base type are not the block's.
- **R15.3 A property and what it exposes are one member** (C#), named after
  the property:
  - a field and a property of the same type whose names are equal up to
    convention (leading underscores and case: `_orders`, `Orders`),
    whatever the staticness of the two;
  - a field that a property of the same type and the same staticness reads
    off its own object or type; a write, or a read of another object's
    field, folds nothing;
  - a captured parameter and a property of the same type whose names are
    equal up to convention.

  Types are the same when they differ only in `nullable` and in which
  collection or wrapper of the platform holds the type, and hold as many of
  it: a `List<Line>` field `_lines` and an `IReadOnlyList<Line>` property
  `Lines` are one member. A collection and an array hold many, anything
  else one, and a wrapper as many as what it wraps (`Lazy<Line>` and `Line`
  are the same). Many never folds into one, nor one into many, by name or
  by read: `List<Line> _lines` stays beside `Line Last => _lines[^1]`, and
  `decimal[] _amounts` beside `decimal Amounts`. The platform types are
  those of the manifest (R7.1 to R7.3), the ones the type resolver reads.
  With different types both members stay. Only a property that can back a value folds: not a
  generated one, an event (a custom `add`/`remove`) or an indexer.

- **R15.4 Captured and copied.** A captured parameter that also initializes
  a field is two members, the parameter and the field: the compiler keeps
  both.
- **R15.5 Members left out.** A generated member, a constant, an enum
  member, an event, an indexer, and an excluded field, property or
  captured parameter (R3.6, R3.11). Of two members of one name the first
  in the code is kept. A field folded into a property is gone with it: when
  the property is excluded, the field does not come back.
- **R15.6 Type.** The member's type resolves through the platform's
  collection and wrapper types only (`lookThrough: 'platformTypes'`):
  `List<Line>` is `*` of the line, `Lazy<Line>` and `Func<Line>` are the
  line. A generic type of the code that
  names a block does not hold one: `IValidator<PlaceOrder>` gives a handler
  no state. One resolution, then the target decides (R5.9). A collection
  of collections is one collection, with the info diagnostic of R7.3, once
  for a member.
- **R15.7 Name and cardinality.** Withdrawn by D23. State names a member
  and counts it as R5.3 and R5.4 say.
- **R15.8 Out of reach.** Withdrawn by D23, with its diagnostic. A data
  block is still told of every member whose type has no word (R5.3).
- **R15.9 Known limit.** The code model does not say whether a property has
  storage of its own. A property that only reads a field of its type and
  staticness, in an initializer or a computed body, therefore folds that
  field (R15.3), although the type may keep two values.
