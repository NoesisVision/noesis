# The system model builder: abstractions and dependencies

The system model builder is the last stage of a scan. A parser writes a
language-neutral _code model_ (see [code-model.md](code-model.md)); the code
normalizer adds to it the facts each language says its own way; the
metadata reader adds what the Noesis annotations say; the builder reads the
result and writes the scanned part of the _system model_: modules,
building blocks, behaviors, layers, libraries, deployable units and the
relations between them. Rules, scenarios, actors and manual processes are no
part of a scan: the builder writes them empty. The rules
it applies (`R4.1`, `R9.3`, …) are those of
[docs/plans/code-model-to-system-model.md](../plans/code-model-to-system-model.md).

The code lives in
`server/backend/src/app/scanners/system-model-builder/`.

## 1. Where it sits

```mermaid
flowchart LR
  parser["Code parser<br/>(dotnet, java)"] -->|ParsedCode:<br/>manifest + files| normalizer["normalizeCode"]
  normalizer -->|ParsedCode with<br/>EXPOSES_STATE and HOLDS<br/>edges and platformTypes| reader["readMetadata"]
  reader -->|ParsedCode with<br/>metadata| builder["SystemModelBuilder"]
  settings[".noesis/settings.json"] -->|SystemModelConfig| builder
  builder -->|SystemModelBuildResult:<br/>model + diagnostics| scanner["Scanner"]
  scanner -->|diagnostics, timings| log["Scan log"]
  scanner -->|SystemModel| caller["Caller, which stores it"]
```

`SystemModelBuilder.build(parsed)` is the only entry point. It is pure: it
reads `ParsedCode` and `SystemModelConfig`, and returns the model together
with the diagnostics it collected. It logs nothing and stores nothing.

### The code normalizer

`normalizeCode(parsed)` in `server/backend/src/app/scanners/code-normalizer/`
runs between the parser and the builder. It answers the three questions
about the code itself that every language answers differently, and writes
each answer into the code model in one form.

**What does a type hold.** It writes one `HOLDS` edge per member a type keeps
a value in: from the type, to the field or property, or to the constructor
whose parameter the type keeps, with the parameter's name in `parameter`.
Visibility and `static` play no part. These are the members the builder
reads both state and collaborators from: the type of a member decides which
it is (R5.9).

| Language | Holding idioms                                                                                                                           |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| C#       | Every field, every property, and every parameter of a primary constructor that the parser marks `csharp.captured`; then the fold (R15.3) |
| Java     | Every field (a record component is a field)                                                                                              |

**Which method reads a held member.** Where a language reads a member
through a method, the two are one, and the method is no behavior. It writes
one `EXPOSES_STATE` edge per such pair: from the type, to the field, through
the method.

| Language | Reader idioms                                                                                                          |
| -------- | ---------------------------------------------------------------------------------------------------------------------- |
| C#       | None: a property is the member itself                                                                                  |
| Java     | The accessor of a record component (R5.7); `getX()`, `isX()` or `x()` of a field `x`, of the field's staticness (R5.8) |

The C# fold (`heldBackingFoldedIntoProperties`) keeps a property and what it
exposes as one member, the property. It drops:

- a field whose type is the property's and whose name is the property's up
  to convention (`_orders`, `orders` and `Orders` are one name), whatever the
  staticness of the two;
- a field whose type and staticness are the property's and that the property
  reads off its own object or type (an `ACCESSES` edge that is not a write,
  with the receiver `this` or `type`);
- a captured parameter whose type is the property's and whose name is the
  property's up to convention.

Two types are the same when they differ in nothing but `nullable` and the
collection or wrapper of the platform that holds the type, and hold as many
of it (`sameHeldType`): a `List<Line>` field and an `IReadOnlyList<Line>`
property of its name are one member, while a `List<Line>` field never folds
into a `Line` property, nor the other way round. A collection and an array
hold many, a wrapper as many as what it wraps. `sameHeldType` reads the
manifest's `platformTypes`, as the type resolver does; the Java reader
idioms match a getter's return type to its field with it too. Only a
property that can stand for a value folds anything: not a generated one, an
event or an indexer. A captured parameter that also initializes a field
stays beside that field: the compiler keeps both. The code model does not
say whether a property has storage of its own, so a property that reads a
field of its type in its initializer or its body folds that field too.

**What is a platform type.** It writes the manifest's `platformTypes`: one
entry per type id or primitive keyword of the language, sorted by `type`.

| Kind         | Meaning                                                      | C# example    | Java example   |
| ------------ | ------------------------------------------------------------ | ------------- | -------------- |
| `primitive`  | A plain value of one kind (`integer`, `uuid`, `datetime`, …) | `int`, `Guid` | `long`, `UUID` |
| `collection` | A collection of its first type argument                      | `List<T>`     | `List<T>`      |
| `dictionary` | Key-value pairs                                              | `Dictionary`  | `Map`          |
| `wrapper`    | Stands for its first type argument; `optional` marks it 0..1 | `Task<T>`     | `Optional<T>`  |
| `nothing`    | Stands for no value                                          | `Task`        | `Void`         |

The tables are data: `dotnet-types.ts` and `jvm-types.ts`, each key in one
table only. The whole table of the language is written, not only the types
the code uses, so the cost does not grow with the code. The wrappers are the
task and future types, the optional types, and the types that give one value
when asked: `System.Lazy<T>` and `System.Func<T>`, and
`java.util.function.Supplier<T>`.

The step is pure: every node stays the same object, every edge the parser
wrote stays in place, the new edges follow them. A fact already present is
not written again, so normalizing twice changes nothing, and a parser that
knows the fact itself may write it. A language the normalizer does not know
is left as it is.

The builder therefore asks no language what state is, what a type holds, nor
what a platform type is. It reads the edges and applies the rules of the
model, the same for every language: no generated, constant, event, indexer
or enum member, one member per name, source order. A static member counts
exactly like an instance one. `TypeResolver` reads
`CodeIndex.platformTypeOf` and applies section 7 of the plan.

### The metadata reader

`readMetadata(parsed)` in `server/backend/src/app/scanners/metadata-reader/`
runs after the normalizer. It answers the one question about the vocabulary
of the model that every language answers differently: what does this
annotation say. It writes the answer into each file as `metadata` (see
[code-model.md](code-model.md)): one entry for the artifact and one per
node, each with its `roles`, its `definition` and the marks the annotations
put on it.

| Piece                | On                                                  | Says                                                                                                         |
| -------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `roles`              | A type, a method, the artifact                      | `buildingBlock` (a type), `behavior` (a method, a delegate type), `library`, `deployableUnit` (the artifact) |
| `definition`         | Any node                                            | The Markdown text of the definition annotation                                                               |
| `excluded`           | A type, a method, a property, a field, the artifact | The scan leaves it out (`self`); on a type also its `namespace`                                              |
| `excludedParameters` | A method                                            | The names of the parameters of its signature the scan leaves out                                             |
| `excludedReturn`     | A method                                            | `true`: the scan leaves out what its signature returns                                                       |
| `layer`              | A type, the artifact                                | The layer's name, and whether it reaches the `namespace`                                                     |
| `sourceOfTruth`      | A type, a property, a field                         | `false`: the data is a copy                                                                                  |

The reader only writes what an annotation says of the element it is on. It
derives nothing: which blocks a namespace layer reaches, or which members an
excluded namespace drops, is for the builder to decide.

The stage has four parts, split so that a parser can take the step over:

| Part                 | Where                                                      | Who needs it                                   |
| -------------------- | ---------------------------------------------------------- | ---------------------------------------------- |
| The `Metadata` shape | `code-parsers/code-model.ts`                               | Every writer and every reader, any language    |
| A `Vocabulary`       | `noesis-dotnet-vocabulary.ts`, `noesis-java-vocabulary.ts` | Whoever reads the annotations of a language    |
| A `LiteralReader`    | `csharp-literals.ts`, `java-literals.ts`                   | The TypeScript reader alone                    |
| `ParameterMembers`   | `csharp-positional.ts`                                     | A language that writes a member as a parameter |

A `Vocabulary` is data with no function in it: the annotation type ids that
make a building block and the kind each names, the ids that make a
behavior in order of precedence, the definition annotation, the library and
deployable unit annotations of an artifact, the exclusion, layer and
not-source-of-truth annotations, and the argument names. An annotation a
language's library does not have is `null` there. A parser can hold a copy
of the table. A
`LiteralReader` turns a literal the parser spelled (`"\"Order line\""`)
back into its string; a parser has the value itself and needs none.
`ParameterMembers` says which members a parameter stands for. C# needs it:
a positional property of a record is written as a parameter of the primary
constructor, and `[ExcludeFromScan]` written there stays on the parameter,
so the reader marks the property (`csharp.positional`) excluded through it.

The rules of reading are the same for every language. An annotation is
matched by the id of its type alone, never by a base type. An argument is
read by name, and only when its value is a literal; one whose literal is
`null` counts as absent. A flag (`ApplyOnNamespace`) is read as the raw
literal, not through the `LiteralReader`: it is set only when the literal
is `true`. Only a type can speak for its namespace, so the flag gives the
scope `namespace` on a type alone; on a member, a parameter and the
artifact it is ignored and the scope is `self`. The reader writes the scope
on a nested type too: ignoring it there, with a warning, is the builder's
rule (R3.7, R13.2). A namespace node is not
read for an exclusion. A layer whose name is empty or blank counts as
absent. The exclusion marks of a signature are read where the signature is:
on the parameters and the return of a method (`[return: ExcludeFromScan]`).
The signature of a delegate type is not read: a delegate is no building
block and has no behavior. The `behavior` role is still written on a
delegate type that carries the annotation, so the builder can say it
dropped it. `[IsNotSourceOfTruth]` is read on the type,
the property or the field that carries it; one aimed at the backing field of
an auto-property (`[field: IsNotSourceOfTruth]`) is not read.

Metadata is a bag, and a role is one piece of it. The definition is
another: a field of the entry, tied to no role and to no annotation type.
A piece of information a future annotation carries is a new field of the
entry and a new line in the `Vocabulary`.

The step is pure, and every node and edge stays the same object. A file
that already has `metadata` is left as it is: a parser that reads its
annotations itself writes the list, and the metadata reader skips that
file. A language without a vocabulary is left as the parser wrote it.

The builder therefore asks no language what an annotation is. It reads
`CodeIndex.rolesOf(node, kind)` and `CodeIndex.definitionOf(node)` and
applies the rules of the model: which type kinds can be a block, the first
of two block roles wins, a name that is no element name gives way to the
code's, a node without a definition takes its documentation.

`CodeIndex` answers for the marks the same way: `layerOf(node)` and
`isSourceOfTruth(node)` return what the entry of that one node says,
`isParameterExcluded(method, parameter)` and `isReturnExcluded(method)`
what the entry of a method says of its signature, and
`artifacts()` what the entry of each artifact says. What a layer or a copy
mark reaches beyond the element it is on is a rule of the model, applied by
a builder or a query.

Exclusion is the one mark `CodeIndex` applies itself, so that no builder can
forget it. `isExcluded(node)` says whether the scan leaves a node out, and
`exclusionCauseOf(node)` why: its `own` mark, an `enclosing` type that is
excluded, a `namespace` that a type of the same artifact excludes (the
namespace of that type or one above it), or its `artifact`. An excluded node
declares nothing: `rolesOf`, `layerOf`, `definitionOf` and `isSourceOfTruth`
answer as if it had no entry, and an excluded artifact has no library, no
deployable unit and no layer. `markedRolesOf(node, kind)` is the raw
question: what the code marks the node with, excluded or not. The building
block builder asks it only to say which marked blocks an exclusion dropped.
Section 3 of the plan has the rules (R3.6 to R3.12).

## 2. The five folders

The folders are layers. Each imports only the ones listed before it, so the
import graph has no cycle, neither between folders nor between files.

| Folder       | Holds                                                                   | Imports                                  |
| ------------ | ----------------------------------------------------------------------- | ---------------------------------------- |
| `shared/`    | Diagnostics, ordering, source location, module id, the settings         | nothing in the builder                   |
| `code/`      | `CodeIndex`: the code model indexed for the builder's questions         | nothing in the builder                   |
| `languages/` | The policy type, `LanguageProfile`, and one profile per language        | `code` (types)                           |
| `queries/`   | Read-only rules over the code model that need more than one lookup      | `code`, `shared`                         |
| `builders/`  | One function per element kind and per relation kind, and `BuildContext` | `queries`, `languages`, `code`, `shared` |

At the root, `system-model-builder.ts` is the composition: it makes the
`BuildContext` and calls the builders.

```mermaid
flowchart TD
  root["system-model-builder.ts<br/>SystemModelBuilder, contextOf"]
  builders["builders/"]
  queries["queries/"]
  languages["languages/"]
  code["code/"]
  shared["shared/"]

  root --> builders
  root --> languages
  root --> code
  root --> shared
  builders --> queries
  builders -.->|"policy types"| languages
  builders --> code
  builders --> shared
  queries --> code
  queries --> shared
  languages -.->|"CodeIndex type"| code
```

Dotted arrows are type-only imports. Every folder also imports the code
model (`code-parsers/code-model.ts`), and `shared/`, `queries/` and
`builders/` import the system model types (`app/system-model`,
`app/element-id`); the diagram leaves these out. Three choices keep the graph free of
cycles:

- **The policy types live in `languages/language-profile.ts`**, not beside
  the builder that asks. A policy type is a contract between the code that
  asks and the language that answers; the builders reach it through
  `BuildContext.profile`, so no language imports a builder.
- **`BuildContext` is an interface in `builders/`**, and the root makes it.
  The builders read it; nothing below them knows it. A query takes what it
  needs as constructor arguments.
- **`code/` knows no language.** `CodeIndex` answers only what the code
  model says. Reading an annotation is the metadata reader's business,
  done before the build.

## 3. Main abstractions

```mermaid
classDiagram
  direction LR

  class SystemModelBuilder {
    +build(parsed) SystemModelBuildResult
  }
  class BuildContext {
    <<interface>>
    code: CodeIndex
    profile: LanguageProfile
    config: SystemModelConfig
    diagnostics: Diagnostics
  }
  class CodeIndex {
    +types() TypeNode[]
    +namespaces() NamespaceNode[]
    +methods() MethodNode[]
    +parentOf(node) DeclarationNode
    +membersOf(type) DeclarationNode[]
    +supertypesOf(type) TypeRef[]
    +resolve(id, from) DeclarationNode
    +overriddenMembersOf(method) MethodNode[]
    +invocationsOf(method) Invocation[]
    +holdingsOf(type) Holding[]
    +rolesOf(node, kind) NodeRole[]
    +markedRolesOf(node, kind) NodeRole[]
    +definitionOf(node) string
    +isExcluded(node) bool
    +exclusionCauseOf(node) ExclusionCause
    +globalNamespaceExcluders() TypeNode[]
    +nestedNamespaceExcluders() TypeNode[]
    +isNested(type) bool
    +layerOf(node) Layer
    +isParameterExcluded(method, parameter) bool
    +isReturnExcluded(method) bool
    +isSourceOfTruth(node) bool
    +artifacts() CodeArtifact[]
    +artifactOf(node) CodeArtifact
    +typesOf(artifact) TypeNode[]
    +withSourceDependenciesOf(artifact) CodeArtifact[]
    +platformTypeOf(type) PlatformType
    +isMemberReader(method) bool
    +artifactIdOf(node) NodeId
  }
  class TypeResolver {
    +resolve(ref, at, subject, lookThrough) ResolvedType
  }
  class LayerPlacement {
    +placedLayerOf(type) PlacedLayer
  }
  class BlockKinds {
    +isData(id) bool
    +isWorker(id) bool
    +workerOf(id) BuildingBlockId
  }
  class InvocationGraph {
    +behaviorsOfMethod(method) Set~BehaviorId~
    +behaviorsReachedByCall(target) Set~BehaviorId~
  }
  class LanguageProfile {
    <<interface>>
    technicalMember: TechnicalMemberPolicy
  }
  class Elements {
    <<interface>>
    records
    found
    +ofNode(node) Id
    +nodesOf(id) Node[]
  }
  class ElementIndex {
    +add(id, nodes) bool
    +withRecords(records) Elements
  }
  class Diagnostics {
    +warning(message, node)
    +info(message, node)
    +debug(message, node)
  }

  SystemModelBuilder ..> BuildContext : creates per build
  BuildContext o-- CodeIndex
  BuildContext o-- LanguageProfile
  BuildContext o-- Diagnostics
  TypeResolver ..> CodeIndex
  TypeResolver ..> Diagnostics
  InvocationGraph ..> CodeIndex
  LayerPlacement ..> CodeIndex
  LayerPlacement ..> Diagnostics
  LanguageProfile ..> CodeIndex : policy reads
  ElementIndex ..> Elements : turns into
  ElementIndex ..> Diagnostics
```

### Responsibilities

**Composition**

- `SystemModelBuilder` — calls the builders in dependency order, sorts
  elements by id and relations by `byRelation`, and returns the model with
  the diagnostics. It holds no rule of its own.
- `BuildContext` — everything a builder reads: an interface in `builders/`,
  made once per build by `contextOf` in `system-model-builder.ts`. A
  builder takes it as its last parameter; `artifactElementsOf` takes its
  `isWritten` callback after it.

**Code** (`code/`)

- `CodeIndex` — the one way to read the code model. It enumerates types,
  namespaces and methods in scan order, navigates the structure
  (`parentOf`, `membersOf`), and follows references: `supertypesOf`,
  `overriddenMembersOf`, `invocationsOf`, and `resolve` for an id. It also
  reads the derived edges: `holdingsOf` a type (`HOLDS`), each holding a
  property, a field, or a method with the parameter the type keeps, and
  `isMemberReader` for a method a held member is read through
  (`EXPOSES_STATE`). And it reads the files' `metadata`:
  `rolesOf(node, kind)`, in the order written, `definitionOf(node)`,
  `layerOf(node)`, `isSourceOfTruth(node)`,
  `isParameterExcluded(method, parameter)` and `isReturnExcluded(method)`.
- **Exclusion is answered here.** `isExcluded(node)` and
  `exclusionCauseOf(node)` apply the reach of an exclusion mark, and the
  answers above are empty for an excluded node (section 1, "The metadata
  reader"). The cause of each node is computed once and kept.
- **An artifact is a `CodeArtifact`**: its id, name and root directory, and
  what its own metadata entry says (`library` and `deployableUnit`, each
  with its name or null; `layer`; `excluded`). An excluded artifact has
  `library`, `deployableUnit` and `layer` null. `artifacts()` lists them in
  manifest order, `artifactOf(node)` gives the one that holds a node,
  `typesOf(artifact)` the types it declares, and
  `withSourceDependenciesOf(artifact)` the artifact followed by its source
  dependencies and theirs, each once, excluded ones included. The objects are made once per index,
  so one can key a map. An artifact the manifest lists without a file is
  not in the index.
- **A node is known by its object.** An id is unique within one artifact
  only, so the index remembers the artifact of every node, and every
  function takes and returns plain nodes (`TypeNode`, `MethodNode`). A
  reference is resolved from the node that makes it: that node's artifact
  first, then its `source` dependencies and theirs, each once. The
  constructor refuses a node two artifacts hold.
- **A namespace has one node per artifact that declares it.** `namespaces()`
  returns them all. No namespace node makes a module: `modulesOf` makes the
  modules from the module paths of the building blocks, so a namespace
  several artifacts declare is one module. The namespace nodes only give the
  module its source location, the first declaration in scan order.
- Helpers over the index: `namespaceName` (the name in a namespace id),
  `enclosingOf` (outer types and namespace), and `withOverridden` (a method, then the members it
  overrides or implements, nearest first).

**Queries** (`queries/`) — the rules that need more than one lookup

- `heldMembersOf` — what a type holds (R5.1, R15.2, R15.5), the one set of
  members state and collaborators are both read from: what
  `CodeIndex.holdingsOf` returns, without what is generated, excluded or
  keeps no value, one member per name, the first in the code. A member is a
  property, a field, or a kept constructor parameter under the parameter's
  name. A function, with no cache and no language.
- `holdsValue` — whether a property or a field keeps a value: not a
  generated one, an event, an indexer, an enum member or a constant. State
  and collaborators share it.
- `TypeResolver` — turns a code `TypeRef` into a building block or a
  primitive with a cardinality (R7.1 to R7.7). Made by the building block
  builder, because it needs to know which types are blocks. It has one
  entry, `resolve(ref, at, subject, lookThrough)`: `subject` names the slot
  in the diagnostic of a type with no word in the model, and null asks for
  no diagnostic; `lookThrough` is `anyGeneric` (the default, R7.6) or
  `platformTypes`, which looks through the platform's collections and
  wrappers only. It caches no result; it only remembers which references it
  has reported as nested collections.
- `LayerPlacement` — the layer of a type (R13.1 to R13.7). It reads every
  layer annotation once, in scan order, and answers `placedLayerOf(type)`
  with the layer's name and the source of the first annotation that named
  it and took effect.
- `InvocationGraph` — the behaviors a call reaches, transitively through
  methods that are no behaviors (R11.1, R11.2). Made by the `invokes`
  relation builder, which gives it the lookup from a method to its
  behavior.

**Builders** (`builders/`)

- Element builders — `buildingBlocksOf`, `behaviorsOf`, `modulesOf`,
  `layersOf`, `librariesOf`, `deployableUnitsOf`. Each finds the elements of
  one kind and writes their records.
- Relation builders — `containsRelationsOf`, `layerRelationsOf`,
  `libraryRelationsOf`, `unitRelationsOf`, `exposesRelationsOf`,
  `extendsRelationsOf`, `memberRelationsOf`, `inputRelationsOf`, `outputRelationsOf`, `invokesRelationsOf`. Each
  returns the relations of one or two kinds; none changes an element.
- `Elements<Id, Record, Node>` — the result of an element builder that other
  builders read: the records, and the link in both directions between an
  element id and the code nodes that make it. `BuildingBlocks` and
  `Behaviors` are its two instances. `BuildingBlocks` adds the
  `typeResolver` and `kinds`. `Behaviors` adds `chosen`: for each behavior,
  the overload that stands for it, whose signature the input and output
  builders read.
- `BlockKinds` — which blocks of the scan hold data and which do work, by
  id: `isData`, `isWorker`, `workerOf`. It reads `BUILDING_BLOCK_PURPOSES`,
  the map beside `BuildingBlockKind` in `system-model.ts` that names every
  kind `data` or `work`.
- `Layers`, `Libraries`, `DeployableUnits` — the records of each kind with
  the map its relation builder reads: `layerOfBlock`, `blocksByLibrary`,
  `modulesByUnit`.
- `artifactElementsOf` — the step libraries and deployable units share
  (R14.1 to R14.4): the artifacts with one role, each named, sourced at its
  directory and under the id it is first to take. `blocksByArtifactOf`
  counts the blocks each artifact declares once, for both builders.
- `ElementIndex` — the mutable form of `Elements` while a builder is still
  finding. It enforces "one id, one element" (R4.3): the first node to
  register an id keeps it, a later one is dropped with a diagnostic.

**Languages** (`languages/`)

- Policy types (`language-profile.ts`) — a policy is a function type: one
  question a builder or query asks about the code, which each language
  answers its own way. One is left: `TechnicalMemberPolicy` asks whether a
  method is technical (`ToString`, `hashCode`), never a behavior by
  convention. What state a type exposes, what a platform type is and what
  an annotation says are no policies: the code normalizer and the
  metadata reader answer them before the build.
- `LanguageProfile` — one policy per question. Adding a question adds a
  field, and the compiler then names every language that has no answer yet.
- Policies (`policies/`) — small factories that return a policy:
  `namedMembers`. They are language-neutral.
- `dotnet/`, `jvm/` — the profiles `CSHARP` and `JAVA`, with their data:
  the technical member names.
- `registry.ts` — `profileFor(language)`, the one place that switches on the
  language.

**Shared** (`shared/`)

- `SystemModelConfig` / `NamespaceConfig` — the repository's settings.
  `NamespaceConfig.modulePathOf` maps a namespace to a module path, or to
  `null` when the settings exclude the namespace.
- `Diagnostics` / `BuildDiagnostic` — what the builder reports instead of
  logging: `warning` for an annotation written where it cannot count
  (`ApplyOnNamespace` on a nested type), `info` for something dropped or
  ignored, `debug` for something the model has no word for; in severity,
  warning is above info and info above debug. `warning`, `info` and `debug`
  take the node the message is about; `infoAt` and `debugAt` take a
  location, for an artifact. `all` returns them in the order
  reported.
- `module-id.ts` — a module path to its `ModuleId` (R6.2).
- `ordering.ts`, `relation-order.ts` — the one deterministic order of the
  output (R10.1), by code unit and never by locale.
- `source-location.ts` — a code `SourceSpan` to a model `SourceLocation`,
  `artifactLocation` for the directory of an artifact (R14.4), and
  `byLocationThenName`, the order of declarations in the source.

### What is cached, and why

| Cache                               | Where             | Why                                                                               |
| ----------------------------------- | ----------------- | --------------------------------------------------------------------------------- |
| Nodes and edges by id, per artifact | `CodeIndex`       | This is the index; built once per build.                                          |
| Lookup order per artifact           | `CodeIndex`       | `resolve` runs for every type reference and every call.                           |
| Exclusion cause per node            | `CodeIndex`       | Every builder asks, and the answer walks up the enclosing types.                  |
| Layer annotations, by level         | `LayerPlacement`  | Read once in scan order, which also fixes the source of each layer.               |
| Behaviors reached per method        | `InvocationGraph` | A method is walked once however many calls lead to it; the same map ends a cycle. |

Nothing else is cached: the other lookups cost a few map reads. State needs
no cache: the normalizer computed it once, and the index holds the edges by
type and the reader methods in a set. Metadata needs none either: the
metadata reader read every annotation once, and the index holds the entries
by node.

## 4. The build, step by step

```mermaid
flowchart TD
  parsed["ParsedCode + SystemModelConfig"] --> context["contextOf<br/>BuildContext"]

  context --> blocks["buildingBlocksOf<br/>BuildingBlocks + TypeResolver"]
  blocks --> behaviors["behaviorsOf<br/>Behaviors"]
  blocks --> modules["modulesOf<br/>ScannedDomainModule[]"]
  blocks --> layers["layersOf<br/>Layers"]
  blocks --> byArtifact["blocksByArtifactOf"]
  byArtifact --> libraries["librariesOf<br/>Libraries"]
  byArtifact --> units["deployableUnitsOf<br/>DeployableUnits"]

  modules --> contains["containsRelationsOf"]
  blocks --> contains
  layers --> inLayer["layerRelationsOf"]
  libraries --> inLibrary["libraryRelationsOf"]
  units --> inUnit["unitRelationsOf"]
  blocks --> ext["extendsRelationsOf"]
  blocks --> members["memberRelationsOf"]
  behaviors --> exposes["exposesRelationsOf"]
  behaviors --> input["inputRelationsOf"]
  blocks --> input
  behaviors --> output["outputRelationsOf"]
  blocks --> output
  behaviors --> invokes["invokesRelationsOf"]

  contains --> relations["relations, sorted by byRelation"]
  inLayer --> relations
  inLibrary --> relations
  inUnit --> relations
  ext --> relations
  state --> relations
  collaborators --> relations
  exposes --> relations
  input --> relations
  output --> relations
  invokes --> relations

  relations --> built["SystemModelBuildResult"]
  modules --> built
  blocks --> built
  behaviors --> built
  layers --> built
  libraries --> built
  units --> built
  context -->|diagnostics| built
```

The order of the element builders follows what each reads:

1. **Building blocks first.** Everything else hangs off a block: a module
   exists only above a block, a behavior is a method of a block, and a type
   reference resolves to a block.
2. **Behaviors, modules, layers, libraries and deployable units** read the
   blocks. A layer and a library exist only where a block is in them; a
   unit holds the modules of blocks.
3. **Relations last**, once every element is known, so a relation can point
   at an element declared after its source.

| Builder               | Relation kinds                                    | Reads                                         |
| --------------------- | ------------------------------------------------- | --------------------------------------------- |
| `containsRelationsOf` | `module_contains_module`, `module_contains_block` | element ids alone                             |
| `layerRelationsOf`    | `layer_contains_block`                            | `Layers.layerOfBlock`                         |
| `libraryRelationsOf`  | `library_contains_block`                          | `Libraries.blocksByLibrary`                   |
| `unitRelationsOf`     | `unit_contains_module`                            | `DeployableUnits.modulesByUnit`               |
| `exposesRelationsOf`  | `exposes`                                         | behavior ids alone                            |
| `extendsRelationsOf`  | `extends`                                         | `CodeIndex.supertypesOf`, `resolve`           |
| `memberRelationsOf`   | `has_state`, `has_collaborator`                   | `heldMembersOf`, `TypeResolver`, `BlockKinds` |
| `inputRelationsOf`    | `has_input`                                       | `Behaviors.chosen`, `TypeResolver`            |
| `outputRelationsOf`   | `has_output`                                      | `Behaviors.chosen`, `TypeResolver`            |
| `invokesRelationsOf`  | `behavior_invokes_behavior`                       | `InvocationGraph`                             |

## 5. How a language plugs in

A builder never asks "is this C#". What a language says its own way reaches
it in one of two forms: a fact the stages before the build wrote into the
code model, or the answer of a policy in the language's profile.

```mermaid
flowchart LR
  subgraph before["Before the build"]
    normalizer["normalizeCode<br/>holding and reader idioms,<br/>type tables"]
    reader["readMetadata<br/>vocabulary, literal reader"]
  end

  subgraph model["In the code model"]
    state["EXPOSES_STATE edges"]
    holds["HOLDS edges"]
    platform["platformTypes"]
    metadata["metadata<br/>roles, definition, marks"]
  end

  subgraph asks["Who reads"]
    held["heldMembersOf"]
    tr["TypeResolver"]
    bb["buildingBlocksOf"]
    beh["behaviorsOf"]
    def["definitionOf"]
    lay["LayerPlacement"]
    art["artifactElementsOf"]
  end

  profile["LanguageProfile<br/>technicalMember"]

  normalizer --> state
  normalizer --> holds
  normalizer --> platform
  reader --> metadata

  beh --> state
  held --> holds
  tr --> platform
  bb --> metadata
  beh --> metadata
  def --> metadata
  lay --> metadata
  art --> metadata
  beh --> profile
```

To add a language: write its `Vocabulary` (annotation ids, argument names)
and its `LiteralReader`, and add one line to `LANGUAGES` in the metadata
reader. Add its holding idioms, its reader idioms and its platform type
tables to `LANGUAGES` in the code normalizer. Write a `LanguageProfile` with its technical member
names, and add one line to `registry.ts`. No builder and no query changes.

To move the metadata step into a parser: give the parser the language's
`Vocabulary` table and have it write `metadata` into every file. The
metadata reader then leaves those files alone, and nothing after it
changes. The first parser release that writes `metadata` bumps the schema
version, as for the `EXPOSES_STATE` and `HOLDS` edges.

To add a relation: write a relation builder, and add one line to
`SystemModelBuilder.build`. No element builder changes.

## 6. A call resolved: `behavior_invokes_behavior`

```mermaid
sequenceDiagram
  participant B as invokesRelationsOf
  participant C as CodeIndex
  participant G as InvocationGraph
  participant E as Behaviors

  B->>C: methods()
  B->>C: invocationsOf(caller)
  C-->>B: calls, each with its target method
  B->>G: behaviorsOfMethod(caller)
  G->>C: overriddenMembersOf(caller), transitively
  G->>E: ofNode(member), through the lookup the builder gave
  G-->>B: source behaviors
  B->>G: behaviorsReachedByCall(target)
  alt target stands for a behavior
    G-->>B: its behaviors
  else target is plain code, not a constructor
    G->>C: invocationsOf(target)
    G->>G: behaviorsReachedByCall(each target)
    G-->>B: behaviors reached transitively
  end
  B->>B: drop the caller itself, order by call site, number from 1
```
