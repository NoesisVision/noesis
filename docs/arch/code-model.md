# The code model: a first read

A parser reads one solution and writes a _code model_: a graph of what the
code declares and what each body does, in a vocabulary shared by every
language. This page walks that model top down. The contract is the zod schema
in `server/backend/src/app/scanners/code-parsers/code-model.ts`; the parsers keep their own copies in
`code-parsers/dotnet/src/Noesis.Parser.Model` and `code-parsers/java/model`.

## 1. What a parse produces

One parse covers one solution and writes one directory,
`code-model/<language>/`, under an output root. It holds a **manifest** and
one **model file per artifact**. An artifact is what one build-tool unit
produces: a C# project, a Maven module, an npm package.

```mermaid
flowchart LR
    S[Solution] --> SC[Parser]
    SC --> M[manifest.json]
    SC --> A1[Sales.Domain.code-model.json]
    SC --> A2[Sales.Api.code-model.json]
    M -. lists, in dependency order .-> A1
    M -. lists, in dependency order .-> A2
```

The manifest's order is the **scan order** of the artifacts: an artifact comes
after every artifact it depends on, and the order does not change from run to
run. The .NET parser lists the project with the fewest transitive project
references first, then by project name, then by the project file's path
relative to the repository root.

The output is temporary. The parser writes to
`.noesis/tmp/parser/` under the repository root unless `--out` says
otherwise; the server points `--out` at a fresh `.noesis/tmp/<uuid>/`, which
git ignores and the server removes once it has read the model.

The manifest is what a consumer opens first. It names the language, the
repository and revision, the parse root, every artifact file in dependency
order, and the diagnostics that belong to the parse as a whole. A model file
repeats only the schema version and the generator, so it can be read on its
own.

```mermaid
classDiagram
    class ParseManifest {
        schemaVersion
        generator
        language
        repository
        root
        artifacts : ManifestArtifact[]
        diagnostics : Diagnostic[]
    }
    class CodeModelFile {
        schemaVersion
        generator
        artifact : ArtifactNode
        nodes : DeclarationNode[]
        edges : Edge[]
        stubs : StubNode[]
        specs : Specs
        diagnostics : Diagnostic[]
    }
    ParseManifest "1" --> "*" CodeModelFile : artifacts[].file
```

Each model file has six parts, and the rest of this page takes them in turn:

| Part          | What it holds                                                                        |
| ------------- | ------------------------------------------------------------------------------------ |
| `artifact`    | The unit itself: name, version, target platform, dependencies                        |
| `nodes`       | Every declaration the artifact makes: namespaces, types, methods, properties, fields |
| `edges`       | Relations between nodes: nesting, inheritance, calls, accesses, annotations          |
| `stubs`       | Minimal placeholders for external symbols the artifact reaches                       |
| `specs`       | What the BDD specs of the artifact declare: rules, processes, actors, scenarios      |
| `diagnostics` | Compiler and parser problems, with locations                                         |

Every list is sorted, so two parses of the same code produce byte-identical
files.

### Versions

`schemaVersion` is the contract between a parser and the service, and the
only one: the service knows no parser version.

- A **parser** writes one schema version, in the manifest and in every model
  file: `CURRENT_SCHEMA_VERSION` in the Java parser's `ParseManifest`,
  `CurrentSchemaVersion` in the .NET one's. A parser release that moves to a
  new schema is a major release, and its README's compatibility table says
  which schema each release writes.

  | Parser              | Writes   | Since                            |
  | ------------------- | -------- | -------------------------------- |
  | noesis-parse-java   | schema 1 | its first release                |
  | noesis-parse-csharp | schema 2 | the section `specs` (section 11) |

- The **service** reads every schema in `READ_CODE_MODEL_SCHEMA_VERSIONS`
  in `code-model.ts`, today 1 and 2; `CODE_MODEL_SCHEMA_VERSION` is the
  newest. Any change to the shape of what a parser writes is a new schema:
  the schemas are strict, so even an added field is one an older service
  refuses. The service keeps reading an older schema while a parser still
  writes it: a model file of schema 1 is one of schema 2 without `specs`,
  and the reader takes a missing `specs` as empty (`specsOf`). A derived
  fact that no parser writes is no new schema (section 6): the service adds
  it after it has read the files. A unit test checks, while the parsers live
  in this repository, that each writes a schema the service reads.
- A **scan** reads the manifest's `schemaVersion` and `generator` first,
  before the rest of it, and refuses a schema the service does not read,
  naming the schemas it reads and the side to update:
  `noesis-parse-java 3.0.0 wrote code model schema 3; this Noesis plugin reads schemas 1 and 2. Update the plugin …`
  for a parser ahead, `… Update the parser with the setup-java-scanner skill.`
  for one behind.

A parser release that keeps the schema needs nothing from the service or
the plugin. One that changes it goes first: the plugin release that reads
the new schema follows once that parser is on Maven Central, or every scan
of a freshly set up build would be refused. The skills install the newest
parser release and pin it back by the compatibility table when the plugin
is behind.

## 2. The graph in one picture

The model is a graph. Six node kinds carry the structure; eight edge kinds
carry the relations.

```mermaid
flowchart TB
    A[Artifact] -- CONTAINS --> N[Namespace]
    N -- CONTAINS --> N
    N -- CONTAINS --> T[Type]
    N -- CONTAINS --> M[Method]
    N -- CONTAINS --> F[Field]
    T -- CONTAINS --> T
    T -- CONTAINS --> M
    T -- CONTAINS --> P[Property]
    T -- CONTAINS --> F
    T -- EXTENDS / IMPLEMENTS --> T
    M -- OVERRIDES / IMPLEMENTS_MEMBER --> M
    P -- OVERRIDES / IMPLEMENTS_MEMBER --> P
    M -- INVOKES --> M
    M -- ACCESSES --> P
    M -- ACCESSES --> F
    M -- USES_TYPE --> T
```

Property and field bodies (accessors, initializers) produce the same
`INVOKES`, `ACCESSES` and `USES_TYPE` edges as method bodies; the picture
shows only the method.

Three ideas organise everything:

- **Declarations are complete.** A node carries every fact about its own
  declaration: visibility, modifiers, type parameters, signature, annotations,
  locations. Nothing about a declaration is spread across edges.
- **Bodies are three facts.** What a method, property or field body does is
  recorded only as `INVOKES`, `ACCESSES` and `USES_TYPE` edges, one per
  site. Nothing is aggregated or inferred.
- **Nothing is guessed.** A site the compiler could not bind produces no
  edge and one diagnostic.

## 3. Identity

Every node has a `NodeId` string:

```
<kind letter>:<canonical path>
```

| Kind      | Letter | Canonical path                                     | C# example                                        |
| --------- | ------ | -------------------------------------------------- | ------------------------------------------------- |
| Artifact  | `A`    | assembly name; external ones add `@` version       | `A:Sales.Domain`, `A:NodaTime@3.3.2.0`            |
| Namespace | `N`    | dotted name, empty for the global namespace        | `N:Sales.Domain.Orders`                           |
| Type      | `T`    | namespace `.` type, `+` for nesting, `` ` ``arity  | ``T:Sales.Domain.Orders.Order+Line`1``            |
| Method    | `M`    | type `#` name `` ` ``arity `(` parameter types `)` | ``M:Sales.Domain.Orders.Order#AddLine`1(int,!0)`` |
| Property  | `P`    | type `.` name; indexers as `this[...]`             | `P:Sales.Domain.Orders.Order.Total`               |
| Field     | `F`    | type `.` name                                      | `F:Sales.Domain.Orders.Order._lines`              |

Parameter types inside a method id use the same canonical grammar as type
references (section 5), so overloads stay distinct and the id never depends
on parameter names. `!0` is the first type parameter of the type, `!!0` the
first of the method. Constructors are `#.ctor`, static initialisers
`#.cctor`, operators `#op_Addition`.

An id carries no language: one parse covers one language, and the manifest
names it. An id is unique **within one artifact file**, not across the parse:
two projects that both declare namespace `Sales.Domain` each have an
`N:Sales.Domain` node. The join key across files is therefore
(artifact, id). An edge or type reference may point at an id its own file
does not declare; the target is looked up in the referencing file first,
then in its dependencies in listed order, then in its stubs.

## 4. Nodes

All five declaration kinds share one base and add their own fields.

```mermaid
classDiagram
    class DeclarationNode {
        id : NodeId
        name
        origin : declared | generated
        locations : SourceSpan[]
        annotations : Annotation[]
        documentation
        languageSpecific : LanguageBag
    }
    class NamespaceNode
    class TypeNode {
        typeKind : class | interface | struct | enum | delegate | trait | typeAlias
        visibility
        modifiers
        typeParameters
        underlyingType
        delegateSignature
        aliasOf
    }
    class MethodNode {
        methodKind : method | constructor | staticInitializer | destructor | operator | function
        visibility
        modifiers
        typeParameters
        signature : Signature
        extensionReceiver
        bodiless
    }
    class PropertyNode {
        visibility
        modifiers
        type : TypeRef
        returnPassing : value | ref
        parameters
        extensionReceiver
        accessors : get | set | init | add | remove
    }
    class FieldNode {
        fieldKind : field | enumMember
        visibility
        modifiers
        type : TypeRef
        passing : value | ref
        constantValue
    }
    DeclarationNode <|-- NamespaceNode
    DeclarationNode <|-- TypeNode
    DeclarationNode <|-- MethodNode
    DeclarationNode <|-- PropertyNode
    DeclarationNode <|-- FieldNode
```

Points that surprise a first reader:

- **An event is a property** with `add`/`remove` accessors. An indexer is a
  property with parameters. A constant is a field with `constantValue`.
  An enum member is a field with `fieldKind: enumMember`.
- **A record is a class or struct** with the `record` modifier, not its own
  type kind.
- **Generated members are nodes too.** A default constructor or a record's
  `Equals` is a node with `origin: generated` and no locations, so edges
  can point at it.
- **A free function** (TypeScript) hangs off its namespace, not off a
  synthetic type.
- **The artifact node** sits outside `nodes`, in `artifact`. It records its
  kind, the name references bind to, the version, the root directory, the
  target platform (`net10.0`), whether it is executable, its dependencies,
  its assembly-level annotations and a `languageSpecific` bag. Each
  dependency is an artifact id plus its kind: `source` for another parsed
  project, `library` for a package, `platform` for the framework.
- **Extension members** carry the extended type in `extensionReceiver`:
  a classic `this` parameter or a C# 14 `extension(...)` block, on methods
  and properties alike.

A `Signature` is parameters, return type, return passing (`value` or `ref`)
and return annotations. A `Parameter` adds passing, `variadic`, `optional`,
a default value and annotations. A `TypeParameter` has an ordinal, variance
and constraints.

Visibility is a closed vocabulary that covers every language: `public`,
`protected`, `private`, `artifact` (C# `internal`), `namespace` (Java
package-private), `file`, and the C# combinations `protectedOrArtifact`
and `protectedAndArtifact`.

## 5. Type references

Wherever a node or edge names a type, it uses a `TypeRef`: a small structural
tree, not a string. The tree is what lets a consumer tell `List<int>` from
`List<string>` without parsing.

```mermaid
classDiagram
    class TypeRef {
        <<abstract>>
        canonical : string
    }
    class NamedTypeRef {
        type : NodeId
        typeArguments : TypeRef[]
        unbound
        nullable
    }
    class TypeParameterRef {
        owner : NodeId
        ordinal
        nullable
    }
    class PrimitiveTypeRef {
        name : int | string | ...
        nullable
    }
    class ArrayTypeRef {
        element : TypeRef
        rank
    }
    class TupleTypeRef {
        elements : TupleElement[]
    }
    class FunctionTypeRef {
        signature : Signature
    }
    class Other {
        pointer, union, intersection,
        structural, literal, dynamic,
        void, unresolved, other
    }
    TypeRef <|-- NamedTypeRef
    TypeRef <|-- TypeParameterRef
    TypeRef <|-- PrimitiveTypeRef
    TypeRef <|-- ArrayTypeRef
    TypeRef <|-- TupleTypeRef
    TypeRef <|-- FunctionTypeRef
    TypeRef <|-- Other
```

Two rules keep the tree small:

- A `named` reference points at a type **by id** and carries its own type
  arguments. Arguments are CLR-flattened: arguments of containing types come
  first, then the type's own.
- A `primitive` reference is a type the language spells with a keyword
  (`int`, `string`, `bool`). `void` and `dynamic` have their own kinds.

Every `TypeRef` has a canonical string, the same grammar the ids use:
``List`1[int]``, `int[,]`, `!0`, `(int,string)`. It is what sorts edges and
what appears inside method ids.

## 6. Edges

Every edge has a `kind` and a `from` node id. What it points at depends on
the kind: a node id when the target is a declaration, a `TypeRef` when the
target is a constructed type.

| Edge                | From → to                              | Target  | Meaning                                                                                                       |
| ------------------- | -------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------- |
| `CONTAINS`          | Artifact/Namespace/Type → child        | id      | Declaration nesting, one hop                                                                                  |
| `EXTENDS`           | Type → Type                            | TypeRef | Declared base class or base interface                                                                         |
| `IMPLEMENTS`        | Type → Type                            | TypeRef | Directly declared interface                                                                                   |
| `OVERRIDES`         | Method/Property → Method/Property      | id      | Directly overridden member                                                                                    |
| `IMPLEMENTS_MEMBER` | Method/Property → Method/Property      | id      | Interface member this member satisfies, plus the constructed interface and the type that declared the mapping |
| `INVOKES`           | Method/Property/Field → Method         | id      | A call, or an object creation (the target is the constructor)                                                 |
| `ACCESSES`          | Method/Property/Field → Property/Field | id      | A read, write or read-write of a member                                                                       |
| `USES_TYPE`         | Method/Property/Field → Type           | TypeRef | A cast, a type test, or a creation that has no constructor                                                    |

Two more edge kinds are **derived**, not parsed. No parser writes them yet;
the code normalizer, the stage between a parser and the system model builder
(`server/backend/src/app/scanners/code-normalizer/`), adds them after the
parse:

| Edge            | From → to                    | Target | Meaning                                                                                                                                                              |
| --------------- | ---------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `EXPOSES_STATE` | Type → Property/Field        | id     | The member the type holds is read through a method: `through` is that method (null is allowed and says nothing)                                                      |
| `HOLDS`         | Type → Property/Field/Method | id     | The type keeps a value in the member. `parameter` is null for a property or field; for a method it is the non-empty name of the constructor parameter the type keeps |

Which method reads a member differs by language: none in C#, where a
property is the member itself; in Java the accessor of a record component
and the getter of a field. The normalizer knows those idioms; the edge says
the result in one form, so a consumer asks no language: the method is one
with the member, and no behavior. The edge keeps its name, but marks the
method a member is read through whether or not the member turns out to be
state. A type may have several edges to one member, one per
method it is read through.

What a type holds differs by language too, and visibility plays no part in
it: its state is read from what it holds. In Java it is every field. In C# it is every field, every property, and
every parameter of a primary constructor the parser marks `csharp.captured`
(the `HOLDS` edge then points at the constructor method and names the
parameter). A C# property and what it exposes are held once, through the
property: a field or captured parameter of its type whose name is the
property's up to convention (`_orders` and `Orders`), and a field of its
type and staticness that it reads off its own object or type, get no edge.
The system model builder reads `has_state` from these edges.

The two edges are part of the schema, but adding them did not bump
`schemaVersion`: every file a schema 1 parser writes is still read. The
first parser release that writes one of them itself bumps the version,
since an older service refuses the kind. The normalizer never writes an
edge that is already there, and the golden models of the parsers hold
neither kind.

The manifest holds the second derived fact, `platformTypes`: what the
platform types and the primitive keywords of the language are. Each entry
has a `type` (a type id such as `T:System.Guid`, or the `name` of a
`primitive` reference such as `int`) and a `kind`: `primitive` with the
`name` of the value kind, `collection`, `dictionary`, `wrapper` with
`optional`, or `nothing`. A wrapper stands for its first type argument:
the task and future types (`Task<T>`, `CompletableFuture<T>`), the optional
types (`Nullable<T>`, `Optional<T>`), and the types that give one value
when asked (`System.Lazy<T>`, `System.Func<T>`,
`java.util.function.Supplier<T>`). The list is sorted by `type` and holds each `type`
once. It is optional in the schema for the same reason the edges did not
bump the version: no parser writes it yet. An entry the manifest already
has wins over the normalizer's.

Each model file holds the third derived fact, `metadata`: what the Noesis
annotations say of its artifact and its nodes. Every language has its own
annotation library (`NoesisVision.Annotations`, `vision.noesis.annotations`)
with its own type names and argument names. The metadata reader, the stage after the
normalizer (`server/backend/src/app/scanners/metadata-reader/`), reads the
`annotations` of the artifact and of every node by the vocabulary of the
manifest's language and writes what they say in one form. The annotations
themselves stay where they are.

The list has one entry for the artifact, first, and one per node, in node
order; the artifact or a node that has nothing to say has none. An entry is
a bag: each piece of information is a field of its own, and a new piece is
a new field. The list is one bag too: the artifact's entry has the same
shape as a node's, and `roles` holds node roles and artifact roles in one
union (`NodeRole`, `ArtifactRole`), so the schema does not say which entry
may carry which role. The reader keeps them apart, and so does `CodeIndex`.

| Field                | Holds                                                                                                           |
| -------------------- | --------------------------------------------------------------------------------------------------------------- |
| `node`               | The id of the artifact or node the entry is about; it is in the same file                                       |
| `roles`              | What it is: a building block, a behavior, a library, a deployable unit                                          |
| `definition`         | The definition an annotation gives the node, Markdown; null when none                                           |
| `excluded`           | Optional. `self`: the scan leaves the node or artifact out; `namespace`: it leaves out the type's namespace     |
| `excludedParameters` | Optional, on a method. The names of the parameters the scan leaves out; absent when none                        |
| `excludedReturn`     | Optional, on a method. `true` when the scan leaves out what it returns; absent otherwise                        |
| `layer`              | Optional. The layer's `name` and `scope`: `self` for the type or artifact, `namespace` for the type's namespace |
| `sourceOfTruth`      | Optional. `false` when the data is a copy; absent otherwise                                                     |

| Role             | On                        | Carries                                            | How many per node                             |
| ---------------- | ------------------------- | -------------------------------------------------- | --------------------------------------------- |
| `buildingBlock`  | A type                    | `blockKind`; `name`, null when the code gives none | One per such annotation, in declaration order |
| `behavior`       | A method, a delegate type | `name`, null when the code gives none              | At most one                                   |
| `library`        | The artifact              | `name`, null when the code gives none              | At most one                                   |
| `deployableUnit` | The artifact              | `name`, null when the code gives none              | At most one                                   |

The roles of one entry come in the order of the table. A `name` or a
`definition` is the string itself, not the literal the code spelled: the
reader has undone the quotes and escapes.

| Mark                 | Read on                                             | C# annotation                                                       |
| -------------------- | --------------------------------------------------- | ------------------------------------------------------------------- |
| `excluded`           | A type, a method, a property, a field, the artifact | `[ExcludeFromScan]`; on a type also `ApplyOnNamespace = true`       |
| `excludedParameters` | The parameters of a method                          | `[ExcludeFromScan]` on a parameter                                  |
| `excludedReturn`     | The return of a method                              | `[return: ExcludeFromScan]`                                         |
| `layer`              | A type, the artifact                                | `[Layer("…")]`, `ApplyOnNamespace = true`; `[assembly: Layer("…")]` |
| `sourceOfTruth`      | A type, a property, a field                         | `[IsNotSourceOfTruth]`                                              |

A mark says only what the annotation says of the element it is on. The
scope `namespace` is written on the type that carries the annotation, and
on no other type of that namespace: reaching the others is the builder's
rule. Only a type can speak for its namespace: a flag set to the raw
literal `true` (`ApplyOnNamespace = true`) gives the scope `namespace` on a
type, nested or not, and is ignored on a member, a parameter and the
artifact, whose scope is always `self`. What the scope means on a nested
type is the builder's rule too: it ignores the annotation there. A namespace node is never excluded by an annotation of
its own. An excluded artifact is the whole project left out. A C#
positional property of a record is written as a parameter of the primary
constructor, and an `[ExcludeFromScan]` written there stays on the
parameter: the reader marks the property (`csharp.positional`) excluded
through that parameter. `[IsNotSourceOfTruth]` is read where it is, on the
type, the property or the field; one aimed at the backing field of an
auto-property (`[field: IsNotSourceOfTruth]`) is not read. A layer whose
name is empty or blank is no layer; of several layer annotations on one
type or artifact, the first that names a layer is taken. The five fields
are optional so that a list written without them is still a valid list;
the Java library has none of these annotations, so a Java file never has
them.

The definition is no role and belongs to no role. Today a separate
annotation gives it (`Definition`); when an annotation that gives a
role also gives the definition (`[Aggregate("Order", "…")]`), the
reader fills the same field and no consumer changes.

`metadata` is optional in the schema, for the same reason as `platformTypes`:
no parser writes it yet. The field is also the handover between the
metadata reader and a parser. A file that has `metadata`, even an empty
list, has had its annotations read, and the metadata reader leaves it as it
is. So a parser can take the step over one language at a time: it holds the
same vocabulary table and writes the same list.

The first five parsed edges describe structure and carry no location. The last three
are the **body facts**, and each carries a `UsageSite`: the source span,
whether the site is inside a lambda or local function (`viaClosure`), and a
`languageSpecific` bag.

```mermaid
classDiagram
    class InvokesEdge {
        from : NodeId
        to : NodeId
        typeArguments : TypeRef[]
        invocationKind : call | extension
        receiver : ExpressionKind?
        site : UsageSite
    }
    class AccessesEdge {
        from : NodeId
        to : NodeId
        access : read | write | readWrite
        receiver : ExpressionKind?
        site : UsageSite
    }
    class UsesTypeEdge {
        from : NodeId
        to : TypeRef
        role : creation | cast | typeTest
        site : UsageSite
    }
    class UsageSite {
        location : SourceSpan
        viaClosure
        languageSpecific : LanguageBag
    }
    InvokesEdge --> UsageSite
    AccessesEdge --> UsageSite
    UsesTypeEdge --> UsageSite
```

`receiver` says what the call or access was made _on_: `this`, `base`, a
`parameter`, a `local`, a `field`, a `property`, a `type` name, a
`typeParameter` (a static abstract member), a fresh `creation`, the
`returnValue` of another call, a `literal`, or `other`. It is what lets a
consumer tell "calls a repository it holds in a field" from "calls a
repository passed in". Static dispatch is `receiver: type`. A member called
or accessed without a written receiver, `Save()` inside its own class, is
`receiver: this`. `receiver` is null only where there is no receiver at all.

Object creation is one fact: `new Order()` is an `INVOKES` of
`Order#.ctor()` with `receiver: null`, and no `USES_TYPE`. A generic type's
arguments ride on that edge: `new Dictionary<string, Order>()` invokes
``Dictionary`2#.ctor()`` with `typeArguments` `[string, Order]`,
CLR-flattened like a `named` reference. `USES_TYPE` with
`role: creation` is left for creations that call no constructor: an array
(`new int[3]`), `new T()` on a type parameter, an anonymous object.

`invocationKind: extension` marks a call to an extension member: `to` is the
static method that declares it, and `receiver` is the extended value.

One edge per site, never aggregated. Counting is the consumer's job.

## 7. Stubs: the edge of the parsed world

An artifact reaches symbols that no parsed artifact declares: `System.Object`,
`NodaTime.Instant`, `List<T>.Add`. For each such symbol the file carries a
**stub**: id, kind, name, type kind for types, and the external artifact it
belongs to. Nothing else, no visibility, no signature, no members.

```mermaid
flowchart LR
    subgraph parsed["Sales.Domain.code-model.json"]
        O["T: Order (node)"]
        subgraph stubs
            E["T: System.Object"]
            L["T: List`1"]
            Add["M: Add(!0) of List`1"]
            N["N: System.Collections.Generic"]
        end
    end
    O -- EXTENDS --> E
    O -- INVOKES --> Add
    L -- CONTAINS --> Add
    N -- CONTAINS --> L
```

Stubs come with their containing types and namespace, and a stubbed type
comes with its base chain, so a consumer can place every reached symbol in
the hierarchy without opening the library. Symbols of other parsed
artifacts are never stubbed: their ids resolve to that artifact's own file.

## 8. The small things

**Annotations.** An `Annotation` is a type reference plus arguments. Every
argument is named by its parameter, so positional and named spellings read
the same. Values are a closed set: `literal`, `type`, `enum`, `array`,
nested `annotation`, or `other`. Annotations live only where they are
declared: in `annotations` of a node, parameter or type parameter, in
`returnAnnotations` of a signature, or on the artifact. There is no
annotation edge.

**Language-specific bag.** The shared vocabulary is closed. Anything that
only one language has goes into `languageSpecific`, a flat,
language-prefixed bag of scalars on the artifact, node, parameter, type
parameter or usage site: `csharp.partial`, `csharp.refKind`,
`java.throws`, `ts.isAmbient`. Unknown keys are allowed and ignored. A
C# 15 union is a type node with `csharp.union` in its bag: a `union`
declaration is a `struct` with the flag, and a class the `[Union]` attribute
marks keeps the kind `class` with the flag. It has nothing to do with the
`union` kind of a type reference. Readers
may depend on `csharp.captured`: on a parameter of a C# primary constructor
(the method node with `csharp.primaryConstructor`) it says the compiler
keeps the parameter as state of the type, because a member body uses it. The
key is absent on every other parameter. The code normalizer reads it for the
`HOLDS` edge; the metadata reader reads `csharp.positional`, the mark of a
record property written as a primary-constructor parameter.

**Locations.** A `SourceSpan` is a file path relative to the repository root
and one-based start and end line and column. A node may have several
locations (a partial class, a namespace spread over files) or none (a
generated member).

**Diagnostics.** Severity, a code (`CS0246` from the compiler, `NS1003` from
the parser), a message, an optional location and a `source` of `compiler`
or `parser`. A parser diagnostic is how an unbound site is reported
instead of a guessed edge. The parser's own codes are `NS10xx` for the code
and `NS20xx` for specs (section 11).

## 9. Reading a file

A method node, and the three edges its body produced, look like this in the
JSON (abbreviated: the node also carries type parameters, annotations,
documentation, `extensionReceiver`, `bodiless` and `languageSpecific`):

```json
{
  "kind": "method",
  "id": "M:Sales.Domain.Orders.Order#AddLine(Sales.Domain.Orders.Product,int)",
  "name": "AddLine",
  "methodKind": "method",
  "visibility": "public",
  "modifiers": [],
  "signature": {
    "parameters": [
      {
        "name": "product",
        "type": {
          "kind": "named",
          "type": "T:Sales.Domain.Orders.Product",
          "typeArguments": [],
          "unbound": false,
          "nullable": false
        },
        "passing": "value"
      },
      {
        "name": "quantity",
        "type": { "kind": "primitive", "name": "int", "nullable": false },
        "passing": "value"
      }
    ],
    "returnType": { "kind": "void" }
  },
  "locations": [
    {
      "file": "src/Sales.Domain/Orders/Order.cs",
      "startLine": 20,
      "startColumn": 5,
      "endLine": 24,
      "endColumn": 6
    }
  ]
}
```

```json
{ "kind": "ACCESSES", "from": "M:...Order#AddLine(...)", "to": "F:Sales.Domain.Orders.Order._lines", "access": "read", "receiver": "this", "site": { "location": { "...": "..." }, "viaClosure": false, "languageSpecific": {} } }
{ "kind": "INVOKES",  "from": "M:...Order#AddLine(...)", "to": "M:System.Collections.Generic.List`1#Add(!0)", "typeArguments": [], "invocationKind": "call", "receiver": "field", "site": { "...": "..." } }
{ "kind": "INVOKES",  "from": "M:...Order#AddLine(...)", "to": "M:Sales.Domain.Orders.Order+Line#.ctor(Sales.Domain.Orders.Product,int)", "typeArguments": [], "invocationKind": "call", "receiver": null, "site": { "...": "..." } }
```

Read it as: `AddLine` reads its own `_lines` field, calls `List<T>.Add` on
that field, and creates an `Order.Line` by calling its constructor. The
`List<T>` method is not declared here, so the file also holds a stub for it,
its type and its namespace.

## 10. What the model deliberately leaves out

No call counts, no transitive closures, no inferred relations, no inherited
members copied down, no local variables, no control flow. Everything here is
one hop and one site, and the consumer composes the rest. Candidate edges
for unbound sites and argument-level facts are deferred. The one exception
is `specs` (section 11): the parser reads the arguments of a spec's calls,
its texts and the fields and methods it names, because the edges cannot say
which argument is which. It reads only what the source says: no run-time
value, no level, no driver.

## 11. Specs

A project that references the BDD toolkit (`NoesisVision.BddToolkit`) has
specs: static readonly fields that declare rules, manual processes, actors
and behaviors, and test methods that return a scenario. The C# parser reads
them into the section `specs` of the project's model file (schema 2); for
any other project the section is empty. A reference is always a node id of
the scan: the field, the test method, the method of a behavior. Only the
system model builder turns these into elements.

```ts
specs: {
  rules: { node; name; kind; behavior }[]; // node: the field; behavior: the method, or null
  manualProcesses: { node; name }[];
  actors: { node; name }[];
  scenarios: {
    node; // the test method
    name;
    illustrates: { element: 'rule' | 'manualProcess'; node }; // node: the field
    steps: { kind: 'given' | 'when' | 'then'; text; actor; behavior; location }[];
    examples: { header: string[]; rows: string[][] } | null;
  }[];
}
```

- **Names.** A name is the identifier as a sentence
  (`PricesOfPlacedOrderAreFinal` gives "Prices of placed order are final"),
  or the string the spec gives as the argument `name`. The toolkit and the
  parser share the one implementation.
- **Kinds.** `kind` is the system model's: `validation`, `state_change`,
  `post`, `computation`, `coordination` or `configuration`.
- **Behaviors.** A behavior is its method. A field initialized by
  `Bdd.Behavior(method group)` names the method of an application service; a
  method group gives no edge in the code model, so the parser reads it from
  the call. A field initialized by `Bdd.Behavior(lambda)` names the one method
  the lambda calls on its first parameter. Two fields of one method name one
  method. The `When` of a rule scenario has the behavior of the rule.
- **Steps.** In the order they are written; an `And` has the kind of its
  stage. A text is a constant or an interpolated string: a hole that is a
  parameter of the test method becomes `<name>`, a constant its value, a
  static member (an enum member among them) its name as lower-case words.
  `actor` is the field of the actor, `behavior` the method; both are null
  for a step without one. `location` runs from the name of the step's method
  to the end of its call.
- **Scenarios.** A scenario is the value an xunit test method (`[Fact]` or
  `[Theory]`) returns. Its rule, manual process and actors are fields that
  declare them; a field that copies one is not read.
- **Examples.** The `[InlineData]` rows of an xunit theory, under the names
  of the test method's parameters, each value as text (`null`, `[1, 2]` for
  an array, the member of an enum, the name of a type); null for a fact.

The parser knows the toolkit by its grammar attributes (`[Declares]`,
`[ScenarioStart]`, `[Illustrates]`, `[Step]`), not by the names of its
methods, and finds the parts of a call by parameter. The reader is one set
of source files in the toolkit (`toolkits/dotnet/bdd/src/Shared/Specs/`),
which the parser and the toolkit's analyzers import with `Specs.props`.

A spec the parser cannot read is a warning of the model file, at the code it
cannot read, and is left out. A behavior it cannot resolve is null: warned
of where it is declared when the declaration cannot be read (`NS2008`,
`NS2009`), where it is named when that is not a behavior field (`NS2009`),
and not at all when its field is declared outside the parsed projects. A
rule whose behavior is null keeps it, and so does the `When` of its
scenarios. Code the reader fails on leaves the specs of its file out
(`NS2000`), and the parse goes on.

| Code     | What cannot be read                                                                     | Left out                    |
| -------- | --------------------------------------------------------------------------------------- | --------------------------- |
| `NS2000` | A file whose specs the reader failed on                                                 | The file's specs            |
| `NS2001` | A scenario that is not the value its test method returns                                | The scenario                |
| `NS2002` | A step text that is neither a constant nor an interpolated string with readable holes   | The scenario                |
| `NS2003` | The rule or manual process of a scenario, not named by a field that declares it         | The scenario                |
| `NS2004` | The actor of a step, not named by a field that declares it                              | The scenario                |
| `NS2005` | A declaration that is not the initializer of a static readonly field                    | The declaration             |
| `NS2006` | A given name or the kind of a rule that is not a constant, or a kind the model lacks    | The declaration or scenario |
| `NS2007` | A rule field without `For(behavior)`                                                    | The rule                    |
| `NS2008` | The lambda of `Bdd.Behavior` that is not one call on its first parameter                | The behavior: null          |
| `NS2009` | A behavior neither a method group nor a lambda, or named other than by a behavior field | The behavior: null          |
| `NS2010` | A theory with a source of rows other than `[InlineData]`                                | The examples: null          |
| `NS2011` | A call in a scenario chain that is not a method of the toolkit, or does not compile     | The scenario                |
| `NS2012` | A second scenario returned by one test method                                           | The second scenario         |
| `NS2013` | A method that returns a scenario but is no xunit test                                   | The scenario                |
