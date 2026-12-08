# Design: the TypeScript parser for the common code model

Status: decided (25 November 2026); the test layout and the binding of
section 7 follow the samples and the decision of 26 November 2026. Amended
on 29 November 2026 after reading `apps/e-nurt` of the e-nurt repository,
the first repository the parser is to scan (section 11): use cases written
as handlers (section 5.5), a rule's kind in its suite's title instead of a
tag (section 7.2), manual processes and their actors from tests
(section 7.8), tests that are no scenario logged (section 7.9), and no
release before TypeScript 7.1 is stable (section 3.3). The options of each
section stay for the record, with the choice marked; section 10 lists the
decisions taken and what is still open. Nothing is built yet; of the
amendment, only the handler layout was tried, in the fourth spike of
section 3.2. Amended again on 30 November 2026: a manual process is a graph
of steps, told by a DSL whose types name each step's actor and behavior, so
a spec holds no tag (section 7.8); it is the one change to a contract. The
DSL was amended the same day, after a comparison with the Screenplay
pattern: a step is a value handed to `Given` or `When`, a role holds only
its own interactions, and a path may share a leg (decisions 25 to 29); a
fifth spike read the new types (section 3.2). Amended on 1 December 2026: a
block and a step spec are told in a DSL as well (`behavior`, `rule`,
`scenario`), the behavior a member of a type and the rule's kind a type's
argument, so no title is read and a runner's own `describe` and `it` tell
nothing (section 7.2, decisions 31 to 36); a sixth spike read those types
(section 3.2).

The .NET parser (`code-parsers/dotnet`) reads a C# solution with Roslyn, the
Java parser (`code-parsers/java`) reads a Maven or Gradle build with javac or
ArchUnit, and both write the common code model of
[`docs/arch/code-model.md`](../arch/code-model.md). This document is the
design of a third parser, `code-parsers/typescript`, that reads a TypeScript
repository into the same model, so the service builds its system model
through the same rules
([`code-model-to-system-model.md`](code-model-to-system-model.md)).

```mermaid
flowchart LR
    R[TypeScript repository<br/>sources and tests] --> P[noesis-parse-typescript]
    P --> M[code-model/typescript/manifest.json<br/>one file per package]
    M --> A[TypeScriptParser adapter<br/>CommandCodeParser]
    A --> B[SystemModelBuilder<br/>typescript.vocabulary.ts]
    B --> S[SystemModel<br/>blocks, behaviors, rules, scenarios]
```

## 1. What is already in place

- The contract names the language: `Language` in `code-model.ts` holds
  `typescript`, the model document says an artifact may be an npm package,
  a free function hangs off its namespace, and `ts.isAmbient` is its example
  of a bag key.
- The closed vocabularies cover TypeScript without a schema change:
  `typeAlias` and `interface` type kinds, the `function` method kind, the
  `file` visibility, the `async` and `readonly` modifiers, and the `union`,
  `intersection`, `literal`, `structural`, `tuple`, `function`, `dynamic`,
  `unresolved` and `other` type references. The parser writes **schema 1**.
- `CommandCodeParser` runs any tool that writes `code-model/<language>/`
  and reads it the same way; a third adapter is a command line and an
  install hint.
- The builder knows a language only through its `AnnotationVocabulary`; a
  third language is a third table, plus the rule changes of section 8.
- The system model already has `rules` and `scenarios`, with
  `behavior_governs_rule` and `illustrates`. A scan leaves them empty since
  `b38267fd` took the feature-file reader out of the service: R12 waits for
  a parser that brings them into the code model. Section 7 is that parser.

## 2. Summary

| Axis                             | Options                                                                                                           | Decided                                                                                                                                   |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Engine (section 3)               | TypeScript 7 native API; TypeScript 6 compiler API; ts-morph; syntax-only; SCIP                                   | TypeScript 7 native API, the async client; no release before 7.1 is stable                                                                |
| Packaging (section 4)            | standalone CLI run by the service; in-process in the service                                                      | standalone CLI, a bun workspace under `code-parsers/typescript`                                                                           |
| Model copy (section 4)           | own copy; type-only import of `code-model.ts`                                                                     | type-only import, as the frontend imports backend contracts                                                                               |
| Artifacts (section 5)            | one per `package.json`; one per `tsconfig` project                                                                | one per `package.json`, its test files included                                                                                           |
| Namespaces and ids (section 5)   | directory; directory and file; directory, with the file in the id only                                            | directory, with the file in the id only                                                                                                   |
| Computed members (section 5)     | none; from the checker                                                                                            | from the checker: `z.infer<…>`, `Pick<…>` and their like get their members                                                                |
| Markers (section 6)              | decorators; JSDoc tags; marker types; framework conventions                                                       | JSDoc tags only, on the type; conventions read from settings may follow later                                                             |
| Use cases (section 5.5)          | a block per handler; a block per module; the factory as the behavior                                              | a block per handler alias, its behavior the `handle` the alias gets from `Handler<…>`                                                     |
| Rules and scenarios (section 7)  | none; from test files; from feature files                                                                         | from test files, told in a DSL: `behavior`, in it `rule.<kind>`, in it `scenario` with `Given`, `When`, `Then`; a spec holds no tag       |
| A rule's kind (section 7.2)      | a tag on the suite; the suite's title; a default; a type of the DSL                                               | the member of `rule` the rule is told with, its kind the argument of that member's type                                                   |
| A rule's behavior (section 7.4)  | the calls of the `When` step; routes and requests read by the parser; a tag with a link; the suite above the rule | the `behavior` suite names it as a member of a type, `behavior<Owner>('member', …)`, which the compiler checks                            |
| Manual processes (section 7.8)   | none; a `process` tag; the actor tag alone; tags on a test and its steps; a DSL typed for the scan                | a graph of steps, each test a path through it, told by a DSL (`manualProcess`, `path`, `When('…', anna.do.file(…))`); a spec holds no tag |
| Tests that are no scenario (7.9) | passed over; logged                                                                                               | logged by the parser                                                                                                                      |
| Free functions (section 8)       | no behaviors; a parser workaround; a builder rule                                                                 | behaviors of a block, by a new builder rule (R9.12)                                                                                       |
| Contracts                        | a new schema; schema 1                                                                                            | code model schema 1, unchanged; the system model gains the steps and paths of a process (section 7.8)                                     |

## 3. The engine

The parser needs what Roslyn and javac give the other two: every declaration
with its signature, every call and member access bound to the declaration it
reaches, and a model for code that does not compile. In TypeScript only the
type checker binds a call: `repo.save(order)` reaches `OrderRepository.save`
through the inferred type of `repo`, which no syntax tree holds.

### 3.1 The state of the TypeScript API (25 November 2026)

- TypeScript 6.0 (March 2026) is the last release of the JavaScript compiler
  and the last to carry the classic API (`ts.createProgram`, `TypeChecker`).
  It is serviced for security and high-severity fixes only, and is published
  beside 7 as `@typescript/typescript6`.
- TypeScript 7.0 is the native compiler. It ships no stable API: the
  `typescript@7.0.2` this repository installs exports only its version and
  `typescript/unstable/{sync,async,ast,fs}`. The API talks to the `tsgo`
  binary over a pipe; syntax trees are read on the client, checker questions
  are requests, most of them with a batch form.
- TypeScript 7.1 is in beta. Checked on the npm registry on 25 November 2026:
  `latest` is 7.0.2 (8 July), `beta` is 7.1.0-beta (20 October), nightlies
  are `7.1.0-dev.*`, and there is no 7.1.0 and no release candidate.
  `typescript@7.1.0-beta` exports `typescript/sync`, `typescript/async`,
  `typescript/ast`, `typescript/fs` and `typescript/proto`: the API has left
  `unstable`.
- From secondary sources, not checked against Microsoft: the team calls the
  7.1 API forward-compatible and promises backward compatibility within 7.x
  once 7.1 is stable; it names what is missing (watch, incremental and
  solution-builder APIs, some utility and checker methods,
  microsoft/TypeScript#64709); the stable release was planned for 24
  November 2026, a date that has passed.
- ts-morph, typescript-eslint and the other API consumers stay on 6.x until
  7.1; ts-morph has no TypeScript 7 support.

### 3.2 Spikes on this repository's TypeScript 7.0.2

Three small projects were read through `typescript/unstable`: a decorated
class, tagged aliases and interfaces, calls across files, into the default
library, through an interface and on `any`; then zod schemas with inferred
aliases, a free function, and a `bun:test` file; then a test written with
step calls (section 7.2) over an application service.

| Question                                                             | Answer                                                                                                                                                                               |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A call to its declaration (`getResolvedSignature`)                   | function, arrow function, method, interface method signature, constructor, `lib.es5.d.ts`                                                                                            |
| A call on `any`                                                      | no declaration, so no edge and one diagnostic                                                                                                                                        |
| A type annotation to its declaration (`getTypeFromTypeNode`)         | resolved across files                                                                                                                                                                |
| JSDoc tags and comment of a symbol                                   | `[{name: "noesis", text: "aggregate"}]`, the comment text                                                                                                                            |
| `{@link Order}` inside a tag                                         | a `JSDocLink` node; the checker resolves its name to the alias declaration                                                                                                           |
| Members of `type Line = {…}` (`getPropertiesOfType`)                 | `sku: string`, `quantity: number`, `note: string \| null \| undefined`                                                                                                               |
| Members of `type Order = z.infer<typeof OrderSchema>`                | every property with its type and its optional flag; its declaration is the property in the `z.object({…})` literal                                                                   |
| Members of `Pick<OrderLine, 'sku'>`, `Partial<Order> & {…}`          | the same, each property pointing at the declaration it comes from                                                                                                                    |
| The element type of `Order.lines` (`z.array(OrderLineSchema)`)       | prints as an object literal, but it is the very type `OrderLine` declares: the two type ids are equal                                                                                |
| `describe`, `it`, `test.each(…)(…)` in a test file                   | each call resolves to its declaration in `bun-types/test.d.ts`; the title is the first argument                                                                                      |
| A JSDoc comment above `describe(…)`                                  | attached to the expression statement, tags included                                                                                                                                  |
| `await Given('…', async () => {…})`, `When`, `Then`, `And` in a test | each is a call under its `await`, with its span; the text is the first argument, a template too; the callee resolves to the helper's declaration, through `const And = Then` as well |
| The calls inside a step's body                                       | resolve as anywhere else, to the tests' helpers and through them to the code                                                                                                         |
| Decorators                                                           | on the class node's modifiers                                                                                                                                                        |
| Time, process start included                                         | 40 to 60 ms                                                                                                                                                                          |
| Node 26                                                              | sync and async clients work                                                                                                                                                          |
| Bun 1.4.4                                                            | the async client works; the sync client fails (`stdout._handle.fd`, a Node internal)                                                                                                 |

A fourth spike, on 29 November 2026, read the handler layout of section 5.5
through `typescript/unstable/async` of the same 7.0.2, on Bun 1.4.4:

| Question                                                                    | Answer                                                                                                         |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Members of `type FileRequestHandler = Handler<FileRequest, Filed>`          | `handle`, its parameter `input: FileRequest`, its return `Promise<Filed>`; its declaration is `Handler.handle` |
| The alias of that type (`Type.getAliasSymbol`)                              | `FileRequestHandler`                                                                                           |
| The contextual type of the object literal the factory returns               | the same type, the alias on it; its `handle` is the interface's member                                         |
| `fileRequest.handle(…)`, the receiver destructured from `Deps`              | the signature's declaration is `Handler.handle`; the receiver's type carries the alias `FileRequestHandler`    |
| `services.fileRequest.handle(…)`, the receiver inferred from a factory call | the same: the alias is on the receiver's type                                                                  |
| Two aliases of one `Handler<In, Out>` with the same arguments               | two types, each with its own alias                                                                             |
| `@noesis applicationService` on the alias                                   | `[{name: "noesis", text: "applicationService"}]`                                                               |

A fifth spike, on 30 November 2026, read the process spec of
`examples/claims-ts` as section 7.8 has it, with roles picked out of the
contract, through the same client; it was run again on 1 December 2026,
once the DSL's types had been made generic over a contract (decision 30):

| Question                                                                    | Answer                                                                                                                           |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| The type of `anna.do` in `anna.do.file(…)` (`getTypeAtPosition`)            | `Does<"Employee", Commands, "file" \| …>`: the alias `Does`, its tag `actingAs`, its first alias argument the literal `Employee` |
| The same of `marta.get`, and of `marta.cannot`                              | `Gets<"Employer", …>` and `Cannot<"Employer", …>`, read the same way, though each is a `Pick` or an `Omit`                       |
| The type of the member `file`, picked out of `Commands` by `Pick`           | `Reaches<FileRequestHandler, (period: …) => Step<Outcome<RequestView>>>`: the alias, its tag `invokes`, both arguments           |
| The member's symbol and its comment                                         | `file`, one declaration, the property of `Commands`; `File a request.`                                                           |
| The same member reached through `Cannot`, an `Omit` of `Commands & Queries` | the same alias, arguments, declaration and comment                                                                               |

A sixth spike, on 1 December 2026, read the block and step specs of
`examples/claims-ts` as section 7.2 has them, through the same client:

| Question                                                                                                 | Answer                                                                                                                                                  |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The type of the callee in `rule.validation('…', …)` (`getTypeAtPosition`)                                | `Rule<"validation">`: the alias `Rule`, its tag `suite rule`, its alias argument the literal `validation`; `rule.stateChange` gives `state_change`      |
| What `behavior` and `scenario` resolve to                                                                | the functions of `test/dsl/spec.ts`, with their tags `suite behavior` and `test scenario`                                                               |
| The type argument of `behavior<Commands>('file', …)` (`getTypeFromTypeNode` of the call's type argument) | `Commands`                                                                                                                                              |
| The member `file` of that type (`getPropertyOfType`)                                                     | one declaration, the property of `Commands`; `File a request.`; its type the alias `Reaches`, tagged `invokes`, its first argument `FileRequestHandler` |
| The same of `behavior<LeaveRequestAggregate>('decide', …)`                                               | the method `decide` of the class, with its comment; its type carries no alias                                                                           |
| The same of `behavior<typeof LeaveRequestAggregate>('file', …)`                                          | the static method `file` of the class                                                                                                                   |
| The same of `behavior<typeof api>('createApi', …)`, `api` an `import type * as`                          | the function `createApi` of the module                                                                                                                  |
| The type of `marta.cannot` and of `marta.cannot.file` in a scenario's `When`                             | `Cannot<"Employer", …>` and `Reaches<FileRequestHandler, …>`, as in a path                                                                              |
| The type of a type name at a position in a type argument (`getTypeAtPosition`)                           | `any`: a type argument is read from its node, not from a position                                                                                       |

### 3.3 Options

| Option                                     | For                                                                                                             | Against                                                                                                                                                     |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A. TypeScript 7 native API**             | the compiler the language continues on; about ten times faster; the spikes answer every question the passes ask | not stable until 7.1; some checker methods missing; a request per question (batched); 7 dropped the options 6.0 deprecated, so an old `tsconfig` needs help |
| **B. TypeScript 6 compiler API**           | complete, synchronous, in-process, documented by a decade of tools; tolerant of legacy `tsconfig` options       | frozen: syntax added in 7.x will never parse; slower on large repositories; a rewrite of the front end is certain later                                     |
| **C. ts-morph over TypeScript 6**          | shorter code for navigation                                                                                     | all of B's limits plus a wrapper's lag and memory; nothing the passes need that the raw API lacks                                                           |
| **D. Syntax only (oxc, swc, tree-sitter)** | fastest, no dependency on the compiler                                                                          | binds nothing: every `INVOKES` and `ACCESSES` would be a guess, which the model forbids                                                                     |
| **E. An existing index (SCIP, TypeDoc)**   | no walker to write                                                                                              | SCIP has occurrences but no signatures as trees, no receivers, no annotation arguments; TypeDoc has no bodies; either needs the compiler beside it anyway   |

**Decided: A.** The parser talks to the compiler through the async client,
so the tool runs on Bun and Node alike. It pins and ships its own
TypeScript, as `noesis-parse-csharp` ships its Roslyn, so the output is the
same on every machine and the golden files hold. The compiler it ships is
not the one the scanned repository installs: e-nurt's `^7.0.2` decides
nothing here.

**7.0 is enough to build on** (29 November 2026). Every question the four
spikes of section 3.2 asked was answered by `typescript@7.0.2`, the stable
compiler, through `typescript/unstable/{async,ast}`. What 7.1 changes is
the standing of the API, not what it can do: the entry points leave
`unstable` (`typescript/async`, `typescript/ast`), and compatibility within
7.x is promised from there on (secondary sources, section 3.1). So the
parser is built on the exact `7.0.2`, with its imports of the compiler in
one module, and moves to 7.1.x when that is stable: new import paths, the
golden files run again. **No parser is released before TypeScript 7.1.0 is
stable** (decided 29 November 2026, before the spike; on that day the npm
registry has `latest` 7.0.2 and `beta` 7.1.0-beta). Whether a release on
the pinned 7.0.2 is acceptable after all is open (section 10). The semantic questions the passes ask are few (symbol
at a node, resolved signature, type of a type node, contextual type, declared
type, properties of a type, base types, JSDoc tags and links, constant value,
alias target, diagnostics) and live in one module, so a method the API
lacks is one place to work around, and the TypeScript 6 API stays a
possible second implementation of that module. C, D and E are rejected.

To settle in the first days of work: the `tsconfig` options TypeScript 7 no longer accepts (for example
`moduleResolution: node10`), which the parser replaces with their nearest
equivalents and reports in a diagnostic, as the Java parser reports a
release its javac does not support (`NS1009`).

## 4. Packaging

### 4.1 Where the parser runs

| Option                                    | For                                                                                                                                                     | Against                                                                                                                                                                                                                     |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A. Standalone CLI**, run by the service | the same shape as the other two parsers; released on its own train, bound to the service only by `schemaVersion`; its tests need nothing of the service | one more thing to install in a scanned repository                                                                                                                                                                           |
| **B. In-process in the service**          | nothing to install                                                                                                                                      | the plugin ships one bundled `main.js`, and the engine needs a native binary per platform; a parser fix becomes a plugin release, against `parser-compatibility.md`; a large repository's check runs inside the MCP process |

**Decided: A.** `code-parsers/typescript` is a package
`@noesis-vision/typescript-parser` with the bin `noesis-parse-typescript`,
laid out as the .NET parser is: `src/model` (file layout, canonical strings,
sorting, the writer), `src/typescript` (loading, the declaration pass, the
body pass, the test pass, the external closure), `src/cli`. Its command line
mirrors `noesis-parse-csharp`: `<path> --out --repository --revision
--repository-root --projects --exclude-projects`, plus `--no-tests` and
`--tests <glob>`; exit codes 0, 2 and 1.

Unlike the other two it needs no foreign toolchain, so it is a **bun
workspace**: `lint`, `knip`, `format:check`, `check-types` and `test` cover
it, and its end-to-end test runs in `bun run ci`, not in
`test:e2e:toolchain`.

### 4.2 How the service finds it

The adapter is `TypeScriptParser extends CommandCodeParser`, and the settings
are:

```json
{ "parser": { "language": "typescript" } }
```

| Option                                          | Like            | Notes                                                                                |
| ----------------------------------------------- | --------------- | ------------------------------------------------------------------------------------ |
| a global tool on the `PATH`                     | the C# parser   | one version per machine; nothing in the repository says which                        |
| a `devDependency` of the scanned repository     | the Java parser | the version is pinned in the repository's lockfile; works offline; adds a dependency |
| `npx`/`bunx` of the newest release at each scan | neither         | needs the network; not reproducible                                                  |

**Chosen:** the `devDependency`, found without configuration: the adapter
runs `<root>/node_modules/.bin/noesis-parse-typescript` when it exists, else
the name from the `PATH`, and an optional `command` in the settings (with
`{out}`, `{root}`, `{name}`, as Java's) covers Yarn PnP and unusual layouts.
An optional `projects` in the settings is the command line's `--projects`:
the packages to parse, by their directories, for a repository whose scan is
not every workspace (section 11.2). The service starts it with the runtime it runs on itself (Bun), so a scanned
repository needs no Node.

### 4.3 The parser's copy of the model

The other parsers keep a hand-written copy of the model in their own
language, and a unit test keeps the three schema versions equal. A parser
written in TypeScript does better: it imports the **types** of
`server/backend/src/app/scanners/code-parsers/code-model.ts`, type-only, as
the frontend imports backend contracts, and validates its golden files with
the zod schema in its tests. The compiler then refuses a parser that does
not fit the schema, and the published bundle carries no service code. The
day the parser leaves the monorepo it takes a copy, as the others have.

## 5. How a repository maps onto the model

### 5.1 Artifacts

| Option                     | For                                                               | Against                                                                                          |
| -------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| **one per `package.json`** | what the model document says; has a name, a version, dependencies | a package with several `tsconfig` files needs a rule for which files it holds                    |
| one per `tsconfig` project | the compiler's own unit                                           | `tsconfig.app.json` and `tsconfig.test.json` of one package become two artifacts sharing sources |

**Decided: the package.** Packages come from the root `package.json`
`workspaces` or `pnpm-workspace.yaml`, else the root package alone; the
manifest lists them in dependency order. A package's sources are the files
its `tsconfig` files include (the union of the projects a solution file
references, and of a `tsconfig.spec.json` or `tsconfig.test.json` beside
it), without `node_modules` and declaration output.

**Test files are part of the artifact** (`*.test.*`, `*.spec.*`,
`__tests__/`, or the globs `--tests` names): they hold the rules and
scenarios of section 7. `--no-tests` leaves them out. A test file's declarations sit in
the namespace of its directory beside the production code; none of them is
a block unless it is tagged.

| Model                      | TypeScript                                                                                                                                                                    |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ArtifactNode.id`, `name`  | `A:<package name>` (`A:@acme/sales`)                                                                                                                                          |
| `version`, `rootDirectory` | from `package.json`; the package directory, repository-relative                                                                                                               |
| `target`                   | the `tsconfig` target (`es2022`)                                                                                                                                              |
| `executable`               | a `bin` entry                                                                                                                                                                 |
| `dependencies`             | a workspace sibling is `source`; a package under `node_modules` is `library` with its name and installed version; the default library (`lib.es2022`, `lib.dom`) is `platform` |
| bag                        | `ts.module`, `ts.moduleResolution`, `ts.strict`, `ts.tsconfig`, `ts.compilerVersion`, `ts.tests`                                                                              |

### 5.2 Namespaces and ids

TypeScript has files where Java has packages. The builder takes a block's
module from the namespace node that contains it, by that node's dotted id
(`code-model-index.ts`, `enclosing`), and reads no other id, so the
namespace decides the modules and the rest of an id is free to be whatever
keeps it unique.

| Option                                                        | Ids                                                                     | Modules in the system model                                       |
| ------------------------------------------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------- |
| A. directory is the namespace; the file is nowhere            | clash: two files of one directory may both declare `Props` or `handler` | one per directory                                                 |
| B. directory and file are both namespace levels               | unique                                                                  | one per file: `orders/order.ts` becomes the module `orders.order` |
| **C. directory is the namespace; the file is in the id only** | unique                                                                  | one per directory, as a Java package or a C# namespace gives      |

**Decided: C.** A namespace is the package's short name followed by the
directories under the compiler's common source directory, so
`packages/sales/src/orders/order.ts` of `@acme/sales` is in `N:sales.orders`,
and a file at the source root is in `N:sales` rather than in the global
namespace, whose blocks the builder drops (R6.1). `namespacePartsToSkip`
removes a level the repository does not want, as it does for `com.acme`.

| Kind      | Spelling                                                                  | Example                                                                  |
| --------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Namespace | package short name, then directories, dotted                              | `N:sales.orders`                                                         |
| Type      | namespace `/` file stem `:` name, `+` for nesting, `` ` `` arity          | `T:sales.orders/order:Order`, ``T:sales.shared/result:Result`1``         |
| Method    | type `#` name `(` parameter types `)`; `#.ctor`                           | `M:sales.orders/order:Order#place(sales.orders/commands:PlaceOrder)`     |
| Function  | file `:#` name `(` parameter types `)`                                    | `M:sales.orders/place-order:#placeOrder(...)`                            |
| Test      | file `:#` suite titles and the test's, joined by `>`, `()`                | `M:sales.orders/order.spec:#Order > place > An empty order is refused()` |
| Property  | type `.` name                                                             | `P:sales.orders/order:Order.total`                                       |
| Field     | file `:.` name for a top-level variable; type `.` name for an enum member | `F:sales.orders/limits:.maxLines`                                        |

A declaration is identified by the file that declares it; a re-export or a
barrel `index.ts` declares nothing. A TypeScript `namespace` declaration is a
namespace node below its directory.

### 5.3 Where TypeScript needs a rule of its own

| TypeScript                                               | In the model                                                                                                                                                        |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `export`                                                 | exported is `public`, not exported is `file`; class members keep their own (`#x` is `private`)                                                                      |
| class property, interface property, accessor             | a **property** node, never a field, so a class property can `IMPLEMENTS_MEMBER` an interface's; fields are enum members and top-level variables only                |
| `type Line = { sku: string }`                            | a `typeAlias` type whose object-literal members are property and method nodes it contains; `aliasOf` keeps the reference                                            |
| `type Order = z.infer<typeof schema>`, `Pick<…>`, mapped | `aliasOf` as written, and the **computed members** of section 5.4                                                                                                   |
| `note?: string`, `string \| null \| undefined`           | the type without the absent members, `nullable: true`; a parameter with `?` or a default is `optional`                                                              |
| `any`; `unknown`, `never`, `object`                      | `dynamic`; primitives by name                                                                                                                                       |
| conditional, mapped, `keyof`, `typeof`, template literal | `other` with the source text                                                                                                                                        |
| `function f()`, `const f = () => …`                      | a method of kind `function` on the namespace; an arrow or function expression that initialises a `const` or a class property is that member's body, with `ts.arrow` |
| statements at the top level of a file                    | the body facts of one generated `staticInitializer` method of the file (`M:sales.orders/routes:#.module()`), written only when there are any                        |
| a test callback (`it('…', () => {…})`)                   | a method node of its own, section 7                                                                                                                                 |
| overloads                                                | one node per symbol, the implementation's signature in the id, the overload signatures in `ts.overloads`                                                            |
| `implements`, `extends`                                  | only what is declared; structural compatibility is never an edge                                                                                                    |
| `new Order()`                                            | `INVOKES` of `#.ctor`, a generated node when the class declares none                                                                                                |
| `const cmd: PlaceOrder = {…}`, `{…} satisfies Line`      | `USES_TYPE creation` of the contextual named type                                                                                                                   |
| `props.onSave()`, a callback parameter called            | an `ACCESSES` of the member, no `INVOKES`, as the C# parser treats a delegate                                                                                       |
| a call the checker cannot bind, or on `any`              | no edge, one `NS1002` (info on `any`, which is legal code)                                                                                                          |
| declaration merging                                      | one node with every location, as a partial class                                                                                                                    |
| `.d.ts` in the sources, `declare`                        | `bodiless`, `ts.isAmbient`                                                                                                                                          |
| JavaScript files, Vue and Svelte components              | deferred                                                                                                                                                            |

Stubs follow the model document: every external symbol reached, with its
containing types, its namespace and a type's declared base chain, belonging
to the library or platform artifact its declaration file comes from.

### 5.4 Computed members

Schema-first code declares its data as a value and derives the type:
`type Order = z.infer<typeof OrderSchema>`. Read as written, such an alias
has no members and its block no state. **Decided:** the parser asks the
checker.

- **When.** The alias's type is no object literal (those have their members
  as written) and resolves to an object type that no class or interface
  declares: an inferred, mapped, picked or intersected type. A union, a
  primitive, an array or a function gets no members; an alias of a class or
  interface is only its `aliasOf`, unless it gives a generic interface its
  type arguments (section 5.5).
- **What.** One property node per property of the resolved type, contained
  by the alias: its name, its type, `nullable` and the optional flag as the
  checker gives them, `ts.computed: true` in its bag.
- **Origin and location.** A computed property that has a declaration (the
  `sku: z.string()` of the schema, the property a `Pick` took) is
  `declared`, located there. One the type system makes with no declaration
  (`Record<'a' | 'b', number>`) is `generated`, without a location. The
  builder reads state from declared members only (R5.1), so a schema's
  properties are state and need no rule change.
- **Types of members.** A computed type has no type node, so its reference
  is built from the checker's type. An anonymous object type that is the
  declared type of exactly one alias is written as a `named` reference to
  that alias: `Order.lines` is `OrderLine[]`, not an array of a structural
  type, because the checker holds one type for both (section 3.2). Declared
  by two aliases, or by none, it stays `structural`.

### 5.5 Use cases written as handlers

Added on 29 November 2026. e-nurt, and this repository's own service, write
a use case as an alias of one generic interface and a factory that returns
an object literal:

```ts
export interface Handler<Input, Output> {
  handle(input: Input): Promise<Output>;
}

export type FileRequestHandler = Handler<FileRequest, Filed>;

export function fileRequestHandler(ports: Ports, clock: Clock): FileRequestHandler {
  return {
    async handle({ request, viewer }) { … },
  };
}
```

Read by the rules above, the alias has no member, the `handle` of the
literal is a closure of the factory, and every call of a handler reaches the
one `Handler.handle`. No use case would be a behavior. **Decided:** the
alias is the use case's block and `handle` its behavior, which takes three
rules in the parser. Each reads what the checker holds; none of them guesses.

1. **An alias that gives a generic interface its type arguments gets that
   interface's members**, computed as in section 5.4 with the arguments
   filled in: `FileRequestHandler` contains
   `handle(input: FileRequest): Promise<Filed>`. The member is `declared`,
   `public`, located at the alias (the declaration that makes it), with
   `ts.computed: true` and the interface's member in `ts.memberOf`. An alias
   of a class, or of an interface without type arguments, stays its
   `aliasOf` alone.
2. **A method of an object literal typed by a named type is a method node.**
   The literal is the value a function returns under a declared return
   type, the initialiser of a variable with a type annotation, or the
   operand of `satisfies`, and the type is an alias or an interface the
   parse declares. Each of its methods and function-valued properties that
   the type has a member for is a method node of kind `function`,
   visibility `file`, contained by the file's namespace as a test's
   callback is (section 7.3), its id the enclosing declaration's with `>`
   and the member's name, with an `IMPLEMENTS_MEMBER` edge to the type's
   member. Its body's calls and accesses are its own edges, not closures
   of the factory, so R11.1 counts them for the behavior. Any other object
   literal stays what it was: part of the body around it.
3. **A call of such a member reaches the alias's member**, not the
   interface's, when the receiver's type carries the alias:
   `decideRequest.handle(…)` with `decideRequest: DecideRequestHandler` is
   an `INVOKES` of `DecideRequestHandler#handle`. The checker keeps the
   alias on the type (`Type.getAliasSymbol`), through a destructured
   parameter and through a value inferred from the factory's call alike,
   and two aliases of one instantiation stay apart (section 3.2). A
   receiver whose type carries no such alias reaches the interface's
   member, as the signature says.

In the system model `FileRequestHandler`, tagged an application service, is
`building_block|requests.FileRequestHandler`, and its behavior
`behavior|requests.FileRequestHandler.handle` takes the `FileRequest`
command. The service keeps the alias's name: named `FileRequest` by its
tag, it would take the id of the command it handles (R4.3). The builder
needs nothing new for it beyond `typeAlias` blocks (section 8.1).

| Option                                               | For                                                            | Against                                                                                  |
| ---------------------------------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| **A block per handler alias, `handle` its behavior** | what the code declares; a tag per use case; R9.1 and R11 as is | three parser rules; every behavior is called `handle`, told apart by its block           |
| A block per module, a behavior per use case          | `Requests.fileRequest` reads well                              | no declaration is that block: `boot/services.ts` holds every module's handlers in one    |
| The factory as the behavior (`behavior of …`)        | no parser rule                                                 | its inputs would be the ports it closes over, its output the handler: not the use case's |

The fourth spike of section 3.2 found all three in the checker of 7.0.2.
The `declaredOn` of rule 2's `IMPLEMENTS_MEMBER` is the function the
literal stands in, the factory; R9.12 reads it to tell a block's factory
from its behaviors (section 8.2).

## 6. Marking building blocks

The builder finds a building block by an annotation on its type (R4.1) and a
named behavior by one on its method. C# has attributes and Java annotations;
TypeScript has no one construct that fits every declaration.

| Option                                                     | Reaches                        | For                                                                                      | Against                                                                                                            |
| ---------------------------------------------------------- | ------------------------------ | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| A. Decorators from an `@noesis-vision/annotations` package | classes and class members only | typed, completed by the editor, the closest twin of the other two                        | nothing for interfaces, type aliases, functions and tests; a runtime import in domain code; two decorator dialects |
| **B. JSDoc tag**: `/** @noesis aggregate */`               | every declaration, and a suite | no dependency, erased by the compiler, one custom tag to declare to TSDoc and lint rules | untyped: a misspelt role is found only by the scan                                                                 |
| C. Marker types: `interface PlaceOrder extends Command`    | classes, interfaces, aliases   | typed, no runtime                                                                        | an inheritance edge, not an annotation: breaks R4.1, "nothing is inherited"                                        |
| D. Framework conventions (`@Entity`, `*.service.ts`)       | what the framework marks       | no work for the user                                                                     | a guess about meaning                                                                                              |

**Decided: B, and only B in the first version.** No annotations package is
published. Every decorator is still written as an annotation (its type an id
built from the decorator function's declaration), as the model asks, and the
vocabulary gives none of them a role.

**The tag.** `@noesis <role> [text]`, one tag per role, on the declaration's
JSDoc comment. The parser knows nothing of the roles:

- the tag becomes an annotation whose type is the stub `T:noesis.tags.<role>`;
- the text is its positional argument `text`;
- a `{@link Name}` in the text is a **type argument**, named by the word
  before it and resolved by the checker, so it follows a rename:
  `@noesis behavior of {@link Order}` has the argument `of`, a reference to
  `T:sales.orders/order:Order`. The words of a link are not part of `text`.

`typescript.vocabulary.ts` maps `T:noesis.tags.aggregate` to the `aggregate`
building block, `T:noesis.tags.behavior` to a behavior, and so on; the
builder reports a `noesis.tags` id it has no role for.

| Tag                                                                                                                                                      | On                                     | Means                                                                                                                                                                                                                   |
| -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `aggregate`, `entity`, `valueObject`, `command`, `query`, `event`, `domainService`, `applicationService`, `repository`, `factory`, `externalIntegration` | a class, interface, type alias or enum | a building block of that kind; the text overrides its name                                                                                                                                                              |
| `inAdapter`, `outAdapter`                                                                                                                                | a class, interface or type alias       | the code that meets an external system: what the system drives the application through, or what the application drives it through (section 6.1)                                                                         |
| `behavior [name] [of {@link Block}]`                                                                                                                     | a method or a function                 | a behavior; the text overrides its name; `of` names the block of a free function (R9.12)                                                                                                                                |
| `actor <name>`                                                                                                                                           | a method, function or type             | an actor who drives the behavior (R9.5)                                                                                                                                                                                 |
| `suite <as>`, `test <as>`                                                                                                                                | a function, or a generic type alias    | a wrapper of a runner's `describe` or `it`: the function, or what a callee typed by the alias is; `as` says what it tells, `behavior`, `rule` or `scenario` (section 7.2), `process`, `path` or `refusal` (section 7.8) |
| `invokes`                                                                                                                                                | a generic type alias                   | a member typed by it, called in a process's step, reaches the behavior of the block its first argument names (section 7.8)                                                                                              |
| `actingAs`                                                                                                                                               | a generic type                         | a call on a receiver of this type is made by the actor its argument names (section 7.8)                                                                                                                                 |
| `exclude`                                                                                                                                                | anything                               | not in the system model                                                                                                                                                                                                 |

The `rule <kind>` tag this document had on a suite is gone (29 November
2026). A rule's suite said its kind in its title until 1 December 2026;
now the kind is the argument of the type the rule is told with
(section 7.2).

```ts
/** A customer's order. @noesis aggregate */
export type Order = z.infer<typeof OrderSchema>;

/** @noesis behavior of {@link Order} */
export function place(order: Order, at: Date): Order { … }
```

**The tag goes on the type** (decided 29 November 2026). Schema-first code
declares a value and a type of one name, and documents the value:

```ts
/** One payslip, by its id. */
export const FindPayslip = z.object({ id: PayslipId });
/** @noesis query */
type FindPayslip = z.infer<typeof FindPayslip> & { viewer: Identity };
```

A building block is a type node (R4.1), and the alias is the type, so the
tag stands on the alias and nowhere else. A block tag on a variable makes no
block; the builder reports it, naming the type of the same name when the
file declares one. An alias needs no `export` to be a block: R4.1 does not
read visibility.

**Conventions later.** A repository that names its files and types by rule
(`core/<module>/application/*` exports `*Handler`) could state the rule once
in `.noesis/settings.json` instead of tagging every declaration. Not in the
first version: tags only, as decided.

### 6.1 External systems and the blocks that connect to them

Added on 29 November 2026. **Decided:** an external system is an actor, for
now; a kind of element of its own may follow. It is named as a person is:
as the actor of a process's steps (section 7.8), `HR system` beside `HR`. `ScannedActor`'s description, "a person or role outside the
code", widens to say so. A system the application only calls, and which
drives nothing (Entra ID in e-nurt), performs no process, so no test names
it and it is not in the model: open (section 10).

The code that connects to a system is not the system. It is a building
block of one of three kinds the contract already has. No
vocabulary writes the two adapter kinds today: Java's `@Adapter` is an
`external_integration`. The TypeScript vocabulary is the first to.

| Kind                   | Tag                   | Is                                                             | Tied to the rest by                                                                   |
| ---------------------- | --------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `external_integration` | `externalIntegration` | the port the application calls an outside system through       | `has_collaborator` from the blocks that hold it; calls of its behaviors               |
| `out_adapter`          | `outAdapter`          | the code that speaks to that system: the port's implementation | `extends`, from the `IMPLEMENTS` edge of its class (R4.4)                             |
| `in_adapter`           | `inAdapter`           | the code an outside system, or a person's browser, drives      | `behavior_invokes_behavior`, from its behavior to the `handle` it calls (section 5.5) |

The SPA's architecture view already reads them so: an `out_adapter` that
`extends` a repository or an integration is that port's adapter, and an
`in_adapter` whose behavior invokes a behavior is its driving adapter
(`system-model-119-in-the-frontend.md`).

An in adapter written as a function has no type to be a block. e-nurt's
route modules declare one beside it, the interface of what they are given,
and R9.12's second case makes the function its behavior:

```ts
/** @noesis inAdapter HR events API */
export interface HrDeps {
  receiveEvents: ReceiveEventsHandler;
}

export function createHrApp(deps: HrDeps) { … }
```

`createHrApp` is the one behavior of `HR events API`, and its call of
`receiveEvents.handle(…)` is a `behavior_invokes_behavior` to
`ReceiveEventsHandler.handle`. A route module is one behavior, whatever the
number of its routes: the routes are calls of one chain, not declarations.

## 7. Rules and scenarios from tests

**Decided:** the parser reads test files, and a scan gives the system model
its rules and scenarios from them.

### 7.1 What the system model asks for

A rule has a name, a kind (`validation`, `state_change`, `post`,
`computation`, `coordination`, `configuration`) and the behaviors that
govern it; a scenario has a name, given, when and then steps, and the rule
it illustrates. The feature-file reader gave both, binding a rule to the one
behavior its scenarios' `When` steps reach; it was removed from the service
because a scan reads the code model and nothing beside it
(`rules-and-scenarios-from-feature-files.md`). So the test files' facts have
to be **in the code model**, and schema 1 has no rule or scenario node.

### 7.2 What a test says

Rewritten on 1 December 2026. The layout of 26 November, three suites of
the runner's own whose titles said the behavior, the rule and its kind
(`describe('People.leave')`, `describe('post: disable the account')`,
`it(…)`), is gone, and stays in section 7.6 for the record. A title is a
string: the behavior was matched by the end of its path and found stale
only by the next scan, and a misspelt kind compiled. **Decided: a block and
a step spec are told in a DSL**, as a process spec is (section 7.8), in the
system model's own shape, which has no feature: a behavior governs rules,
and scenarios illustrate a rule.

```ts
behavior<Commands>('file', () => {
  rule.validation('a request stays within the yearly allowance', () => {
    scenario('refuses more days than are left', async () => {
      const filed = await When(
        'Anna files the whole of April and May',
        anna.do.file(TWO_MONTHS),
      );

      Then('it is refused for exceeding what she has left', () => {
        expect(filed).toEqual(refused('allowance_exceeded'));
      });
    });
  });

  rule.stateChange('a filed request waits for the employer', () => { … });
});
```

No spec calls `describe` or `it`, and none carries a tag. The DSL is the
project's own few lines, or a package's; `examples/claims-ts` has one
(`test/dsl/spec.ts`), and its declarations carry the tags, once:

```ts
/** @noesis suite behavior */
export function behavior<Owner = never>(
  member: Behaviors<Owner>,
  rules: () => void,
): void { … }

export type RuleKind =
  | 'validation' | 'state_change' | 'post'
  | 'computation' | 'coordination' | 'configuration';

/** A rule of `Kind` and the scenarios that illustrate it. @noesis suite rule */
export type Rule<Kind extends RuleKind> = ((
  name: string,
  scenarios: () => void,
) => void) & { readonly [kind]?: Kind };

export interface Rules {
  readonly validation: Rule<'validation'>;
  readonly stateChange: Rule<'state_change'>;
  readonly post: Rule<'post'>;
  readonly computation: Rule<'computation'>;
  readonly coordination: Rule<'coordination'>;
  readonly configuration: Rule<'configuration'>;
}
export const rule: Rules = { … };

/** @noesis test scenario */
export function scenario(name: string, steps: () => void | Promise<void>): void { … }
```

| In the test                                                                                    | Is                                                                                          |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| a call of a function tagged `@noesis suite behavior`                                           | the behavior that governs the rules in it: its type argument and its first argument name it |
| a call, in it, whose callee is typed by an alias tagged `@noesis suite rule`                   | a rule: its first argument the name, the alias's first type argument the kind               |
| a call, in that, of a function tagged `@noesis test scenario`                                  | a scenario: its title the name                                                              |
| a call of `Given`, `When`, `Then`, `And` or `But` in the scenario's body, or in a leg it calls | a step of the scenario, in source order: its first argument the text                        |
| a call of a function tagged `@noesis suite process`, `test path` or `test refusal`             | a process, a path of it or a refusal, and no scenario (section 7.8)                         |
| a suite of the runner's own (`describe`), around these or between them                         | nothing: it says nothing, at any depth                                                      |
| a test of the runner's own (`it`, `test`)                                                      | nothing in the system model, and a diagnostic (section 7.9)                                 |

**The behavior** is a member of a type: `behavior<Owner>('member', …)`.
The type argument is one of four things.

| `Owner`                                               | `member`                            | The behavior                                                        |
| ----------------------------------------------------- | ----------------------------------- | ------------------------------------------------------------------- |
| a block: a class, an interface, a handler's alias     | `'decide'`, `'handle'`              | that member's (R9.1; section 5.5 for an alias)                      |
| a class's static side, `typeof LeaveRequestAggregate` | `'file'`                            | that static member's                                                |
| a module, `typeof api` after `import type * as api`   | `'createApi'`                       | that function's (R9.12)                                             |
| a contract the specs are written against, `Commands`  | `'file'`, typed `Reaches<Block, …>` | the one behavior of the block the member's type names (section 7.8) |

A block spec names the block. A step spec names a member of its contract,
the one a process spec calls as `anna.do.file(…)`: the contract says once,
for every spec and every layer, which block each interaction reaches, and
the spec imports no code of the application. The compiler checks all of
it: `Behaviors<Owner>` holds the members of `Owner` that can be called, so
a misspelt member, a getter or `prototype` does not compile, and neither
does a call that names no owner. That last needs a line of its own in the
DSL: left to infer `Owner` from `'file'`, TypeScript makes it
`{ file: any }`, so a member typed `any` is no behavior. The runner prints
the member's name alone (`file > validation: a request stays…`); the block
is in the type, which a runner's title cannot hold.

**A rule's kind.** Every rule of the system model is of one of six kinds,
and the test says which by the member of `rule` it is told with:
`rule.validation`, `rule.stateChange`, `rule.post`, `rule.computation`,
`rule.coordination` or `rule.configuration`. Each is a `Rule<Kind>`, the
kind spelt as the model spells it (`state_change`) and held by a property
nothing sets, as `Reaches` holds its block (section 7.8): without it the
alias would lose its argument. `RuleKind` is the DSL's copy of the model's
six, and the builder checks the kind it is handed against the model's
(R12.6). There is no default kind, and no kind in a title: the DSL still
hands the runner `validation: a request stays…` to print, which no scan
reads. Until 1 December 2026 the title was where the kind stood
(`describe('validation: …')`, decision 18), and before 29 November a
`@noesis rule <kind>` tag.

**The nesting** is the DSL's to hold as well: `rule` outside a `behavior`,
`scenario` outside a `rule` and a `behavior` inside another throw when the
file is read, before any test runs. A scan says the same of a spec whose
DSL does not (R12.6).

**A step call** is known by its shape, wherever its function is declared:

- the callee is written with the name `Given`, `When`, `Then`, `And` or
  `But`, with a capital or a small first letter (`steps.Given` counts by its
  last name);
- it has two arguments or more, and the first is a string literal or a
  template;
- it stands in the scenario callback's own body, awaited or not, its value
  kept or not, or in the body of a leg that body calls (section 7.8). A
  step call inside a nested function, another step's body included, is an
  ordinary call.

What a step takes as its second argument is the project's choice, and
`examples/claims-ts` has both. **In a step spec a step is a value**, the
same `Step` a path's is (decision 25): `When('…', anna.do.file(period))`.
`Given` and `When` take nothing else, so each holds one interaction by one
person, and the parser writes its actor and its behavior as it does for a
path's (section 7.8). The scenarios gain what the paths have: a refusal by
role is `marta.cannot.file(…)` and stops compiling when the roles change, a
stretch of `Given`s is a leg, and a scenario that fails says how far it
got. The DSL also holds a scenario's `When` to its behavior: a scenario of
`file` whose `When` takes another member of the contract fails, so what is
not the behavior is a `Given` before it or a check inside a `Then`. **In a
block spec a step takes a function** (`When('it is rejected', () =>
request.decide(…))`): a block is exercised by calling it, nobody acts in a
role, and the scan reads the step's text alone.

A suite or a test is recognised by what its call resolves to, not by its
name: a declaration in the typings of `bun:test`, `vitest`, `@jest/globals`
or `@types/jest`, `node:test` or `@types/mocha`; a function tagged
`@noesis suite` or `@noesis test`; or a callee whose type is an instance of
an alias tagged so, as `rule.validation` is a `Rule<'validation'>`. Only
the tagged ones tell a rule, a scenario or a process.

### 7.3 In the code model

Schema 1 holds this with what it has: a node for the test, and annotations
for what the suites and the step calls say.

- **A test is a method node.** The callback of a test call is a function
  with a body, so it is written as one: kind `function`, visibility `file`,
  its `name` the title, its location the call, contained by its file's
  namespace, its id from the titles around it (section 5.2; a repeated
  title gets `~2`). The calls, accesses and creations of its body are edges
  from it, as any function's are. A runner's modifier (`skip`, `only`,
  `each`) is in `ts.testModifier`.
- **A suite is not a node.** Its body and its hooks are top-level code of
  the file (section 5.3).
- **What the test carries**, as annotations in this order:

| Annotation type (a stub) | From                                                                | Arguments                                                                                                                            |
| ------------------------ | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `T:noesis.tests.suite`   | each enclosing suite, outermost first                               | `name` (the first argument), `description` (the text of a JSDoc comment on its statement, when there is one), `startLine`, `endLine` |
| `T:noesis.tags.<role>`   | each `@noesis` tag on that suite's statement, after the suite's own | the tag's own (section 6)                                                                                                            |
| `T:noesis.tests.test`    | the test call                                                       | `name` (the title), `runner` (`bun:test`)                                                                                            |
| `T:noesis.tests.step`    | each step call in the callback's own body, in order                 | `keyword` (`given`, `when`, `then`, `and`, `but`), `text`                                                                            |

A step's `keyword` is the callee's name in small letters. Its `text` is the
first argument's: a template with substitutions gives its source text, the
placeholders as written. A suite and a test told by a tagged wrapper carry
a few arguments more, written only where the tags are found:

| Annotation             | Argument  | Value                                                                                                                                                                     |
| ---------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `T:noesis.tests.suite` | `as`      | a literal: the text of the `@noesis suite` tag on the function the suite's call resolves to, or on the alias its callee is typed by; absent for a runner's own `describe` |
| `T:noesis.tests.suite` | `kind`    | a literal: the first type argument of that alias, when the callee is typed by one and the argument is a string literal (`validation` of `Rule<'validation'>`)             |
| `T:noesis.tests.suite` | `member`  | a literal: the node id of the member the call names, when the call has one type argument and its first argument is a string literal that names a member of that type      |
| `T:noesis.tests.suite` | `invokes` | a type: the first type argument of that member's type, when it is an instance of an alias tagged `@noesis invokes`                                                        |
| `T:noesis.tests.test`  | `as`      | a literal: the text of the `@noesis test` tag on the function the test's call resolves to; absent for a runner's own `it`                                                 |

The `member` of a suite is read from the node of the call's type argument
(`getTypeFromTypeNode`) and the property of that name; where the type
argument is a handler's alias, it is the alias's own member (section 5.5,
rule 3). A step whose second argument is a call of a contract's member
carries `member`, `invokes` and `actor` of its own, in a scenario as in a
path, and a test whose `as` is set reads the legs it calls; section 7.8
has both.

The parser interprets nothing: it does not know what a rule or a behavior
is. It says which suites a test stands in, what the tags on their wrappers
say and what the types beside them name, and that five names open a step.

### 7.4 How a rule finds its behavior

**Decided (1 December 2026): the `behavior` suite names it as a member of
a type**, and the builder follows the node the parser found (R12.4). It
replaces the answer of 26 November, the suite above the rule naming the
behavior by an identifier in its title (`describe('People.leave')`), which
was a string three times over: matched by the end of a behavior's path, so
two blocks of one name needed a longer one; stale after a rename until the
next scan said so; and never seen by the compiler.

The typed forms were set aside on 26 November for two reasons, and both
are answered. A test at the HTTP surface does not import what it names: a
step spec names a member of the contract it is written against, a type it
imports already, and the contract names the block. A function reference
reaches no method without `.prototype` and no interface's member: a type
argument and a member's name reach every one of them, a static member and
a module's function too (section 7.2).

The first sample's `When` was a request over HTTP, which the type checker
follows to the framework's `request` and no further; what answers is
chosen by a path, a string. That still rules out reading the behavior off
the calls of the `When` step. In a step spec the `When` is now a step of
the contract, typed by the block it reaches, and the builder checks it
against the suite (R12.6) rather than reading the behavior from it: a
block spec's `When` is a plain call, and one rule serves both.

| Option                                                                 | For                                                                                                     | Against                                                                                                                         |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| **A member of a type: `behavior<Owner>('member', …)`**                 | checked by the compiler; exact, the member's own node; a contract's member serves HTTP, a bus or a page | a DSL to write the suite with; the runner prints the member's name alone                                                        |
| The suite above the rule names the behavior in its title (26 November) | the system model's own shape; the same for a call, HTTP, a bus or a queue; no DSL                       | a string: a renamed behavior is found by the next scan, not by the compiler; matched by the end of a path                       |
| The calls of the `When` step, walked to a behavior (R11.2)             | nothing to write                                                                                        | binds nothing over HTTP or a bus; rules for which call is the action and which its input                                        |
| The `When` step's own type, where it is a step of a contract           | nothing to write in a step spec                                                                         | nothing for a block spec; the behavior would not be seen in the spec, which is asked for                                        |
| The parser reads routes and requests and joins them by method and path | nothing to write, over HTTP too; a spike found Hono's registrations and the helper                      | a reader for each framework; an edge the checker did not bind; a handler that calls two behaviors; nothing for a bus            |
| A tag with a link: `/** @noesis rule of {@link People.leave} */`       | follows a rename in the editor                                                                          | the test must import what it names, which a test at the HTTP surface does not; an annotation value has no reference to a method |
| The behavior itself as the suite's label: `describe(leave, …)`         | bound by the checker                                                                                    | a function only: no method without `.prototype`, no interface's member; the same import                                         |
| The owner as a value, `behavior(LeaveRequestAggregate, 'decide', …)`   | the runner can print the block's name                                                                   | a handler's alias and a contract have no value; two forms for one thing                                                         |

### 7.5 In the builder: R12

R12 of `code-model-to-system-model.md` is built again, over test nodes
instead of feature files, in the words of roles so it names no language.
The TypeScript vocabulary gives `T:noesis.tests.suite` the role `suite`,
`T:noesis.tests.test` the role `scenario` and `T:noesis.tests.step` the role
`scenarioStep`. There is no `rule` role: a rule is a `suite` role whose
`as` is `rule`.

- **R12.1 A scenario** is a method with a `scenario` role whose `as` is
  `scenario`, and at least one `scenarioStep` role (a path of a process and
  a refusal are no scenario, R13; a test with no `as` is none either). Its
  name is the `scenario` role's `name`, its source the node's location.
- **R12.2 A rule** is the scenario's innermost `suite` role whose `as` is
  `rule`. Its name is the role's `name`, whole; its kind the role's `kind`,
  one of the six of the system model, spelt as the model spells them. Its
  description is the role's `description`, its source the test's file with
  the role's lines.
- **R12.3 Steps** are the `scenarioStep` roles in order, those of the legs
  the scenario calls in their place: `given`, `when` and `then` are the
  kinds, `and` and `but` take the kind before them, `given` at the start;
  the text is as written. A step whose text is empty is left out.
- **R12.4 The governing behavior** is named by the innermost `suite` role
  whose `as` is `behavior`, outside the rule's. Where the role has an
  `invokes`, it is the one behavior of the block `invokes` names, as a
  step's is (R13.3); otherwise it is the behavior built from the method
  its `member` names (R9.1, R9.12). That behavior governs the rule, which
  the scenario illustrates. Suites with no `as`, at any depth, say
  nothing.
- **R12.5 Ids and order.** `rule|<module path>.<name>` in the module of the
  governing behavior, `scenario|<rule path>.<name>`. A rule is its id: the
  suites of one name under several behaviors of one module are one rule,
  governed by each, with one `behavior_governs_rule` per behavior and the
  description, kind and source of the first. One `illustrates` per
  scenario. Tests are read by file, then by line.
- **R12.6 Dropped, with a diagnostic:** a scenario in no rule's suite, or a
  rule in no behavior's; a behavior's suite with no `member`, or whose
  `member` is a method no behavior was built from, or whose `invokes`
  names a block of not exactly one behavior; a rule whose `kind` is absent
  or none of the six; a rule or scenario whose name is no `ElementName`; a
  scenario with no step that has text; a scenario whose id another took
  first; a rule whose suites give it two kinds, which keeps the first. A
  scenario with a `when` step whose `invokes` names another block than its
  behavior's suite does is kept, and named in a diagnostic. A test with no
  `as` is no scenario; the parser has already said so (section 7.9).

### 7.6 Options considered

How the facts enter the code model:

| Option                                                        | For                                                            | Against                                                                                                              |
| ------------------------------------------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| **A. Test nodes with annotations** (above)                    | schema 1 as it is; the builder reads roles, as everywhere else | annotations that no code wrote as annotations; a callback promoted to a node                                         |
| B. The same facts in the test node's bag (`ts.test.steps`, …) | no made-up annotation types                                    | the builder would read `ts.` keys, the language knowledge `code-model-as-the-only-contract.md` wants out of it       |
| C. Rule and scenario nodes of their own                       | the honest shape; serves every language                        | a schema change: version 2, three parsers and the service to move together. Right for the day JUnit and xUnit follow |
| D. Feature files and `cucumber-js` step definitions           | the earlier design; Gherkin gives rules, kinds and steps       | not what TypeScript code bases write; still needs C to enter the code model. Possible later beside A                 |

How a test says its rule and its steps:

| Option                                                                        | For                                                                                              | Against                                                                                                                                      |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **A DSL: `behavior`, `rule.<kind>`, `scenario`**, known by tags on it (above) | the spec says the three by name; no title is read; the compiler checks the behavior and the kind | a DSL to bring or to write; a spec of the runner's own `describe` and `it` tells nothing; five step names stay reserved                      |
| Suites of the runner's own, known by place, the kind in a title (26 November) | the layout the projects write; no DSL                                                            | a rule's title opens with its kind and the behavior's is an identifier: strings, checked by the scan alone. Replaced on 1 December 2026      |
| Both layouts read                                                             | a project moves when it wants                                                                    | two ways to tell one thing, and the weaker one kept                                                                                          |
| The kind as an argument, `rule(validation, '…', …)`                           | the kind is a value                                                                              | an import a kind; the editor lists nothing after `rule.`                                                                                     |
| A function a kind, `validation('…', …)`                                       | shortest                                                                                         | the word `rule` is gone from the spec                                                                                                        |
| The kind a literal of a union, `rule('validation', '…', …)`                   | checked by the compiler                                                                          | a string in the spec still                                                                                                                   |
| The kind in the tag of six functions (`@noesis suite rule validation`)        | no type to read                                                                                  | a string in a tag, which no compiler checks against the six                                                                                  |
| The kind in a tag on the rule's suite (`@noesis rule validation`)             | the title stays the rule's name alone                                                            | a tag in a test for what a suite can say. This document's answer of 26 November, replaced on 29 November 2026                                |
| A flat suite whose tests are each a rule and its scenario                     | what e-nurt writes today: no suite to add                                                        | the behavior and the kind would need tags; a rule could have one scenario only. Set aside on 29 November 2026                                |
| A default kind (`post`) for a rule that states none                           | nothing to tag                                                                                   | a guess: the model has six kinds, and most rules would carry one nobody chose. Set aside on 26 November 2026                                 |
| Prefixes in titles (`describe('Rule: …')`)                                    | says which suite is which at any depth                                                           | not what the projects write; a title again                                                                                                   |
| Step calls, known by a tag on the helper (`@noesis step when`)                | any name                                                                                         | one more thing to tag, for no project that asks. Can follow                                                                                  |
| Comments (`// given …`), as `implement-java-spring` writes for JUnit          | no helper; a test gains its steps without a change to its code                                   | a part ends where the next comment starts, by lines; nothing ties the text to its code. This document's first answer, replaced by the sample |

What a step of a scenario takes:

| Option                                                          | For                                                                                                             | Against                                                                                     |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| **A `Step` in a step spec, a function in a block spec** (above) | one way to tell an interaction, in a scenario and in a path; the `When` is held to its behavior; legs, refusals | two `Given`s of one name, in two modules; a `Given` of several interactions becomes several |
| A function everywhere (until 1 December 2026)                   | any project's helper serves; one `Given`                                                                        | two interactions in one step compile; nothing ties the `When` to the behavior               |
| One `Given` that takes either                                   | one import                                                                                                      | a function compiles in a path again, which decision 25 closed                               |

### 7.7 Limits

- The behavior's runner title is its member's name alone: `of` of
  `DateRangeVO` and `of` of `LeaveAllowanceVO` read alike in the runner's
  output, each under its file, and are told apart by the scan, which reads
  the type.
- Nothing checks that a block spec's `When` exercises the behavior its
  suite names. A step spec's is checked twice: by the DSL when the spec
  runs, and by the scan (R12.6).
- A rule's id holds its module and its name, not its behavior: rules of one
  name under two behaviors of one module are one rule that both govern
  (R12.5).
- A rule's or a scenario's name with a `.` or a `|` in it is no element
  name, so it is dropped (R12.6).
- Steps are read in the scenario's own body and in the legs it calls, and a
  leg is a function of the spec's own file: a step call in a `beforeEach`
  hook, or in a helper of another module, is not part of the scenario.
- A scenario belongs to one behavior, the one its suites stand under.
- A member of a contract names a behavior only through a block of exactly
  one (R12.4), as a process's step does.
- `RuleKind` is written in the DSL, apart from the model's six: a kind the
  model gains is added to both.

### 7.8 Manual processes

Added on 29 November 2026; rewritten on 30 November 2026, when a process
became a graph of steps told by a DSL in the specs, in place of the `actor`
tag on a test and the `invokes` tag on each of its steps. The system model
has had `actors` and `manualProcesses` since
`actors-and-manual-processes.md`, with `performs` from an actor to a
process and `process_invokes_behavior` from a process to the behaviors it
calls, in order; no scan has found a process. A test file is where one is
written down. The DSL was amended later on 30 November 2026, after a
comparison with the Screenplay pattern (decisions 25 to 29).

**What a manual process is.** Work in which a user meets the application
more than once, and the user, not the system, decides which step comes next
and what to enter at each. A process of one step is still a process: one
interaction the user chooses to make.

**Decided (30 November 2026): a process is a graph of steps, and each test
is one path through it**, as a scenario is one example of a rule. The
contract of 29 November held a process, its actors and the behaviors it
calls, an `order` each, and lost four things the tests say: a behavior
called at two steps was kept once (the second decision of
`correct a request the employer sent back`); no step said who takes it; a
step's own words were gone; and a process could neither branch nor loop.
The system model gains:

| Element or relation        | From → to       | Carries                                                                                                   |
| -------------------------- | --------------- | --------------------------------------------------------------------------------------------------------- |
| `manual_process`           |                 | a name, a description, a source, as now                                                                   |
| `process_step`             |                 | `process_step\|<process>.<step>`, a name, a source                                                        |
| `process_path`             |                 | `process_path\|<process>.<path>`, a name, a description, a source                                         |
| `process_contains_step`    | process → step  |                                                                                                           |
| `performs`                 | actor → step    | who takes the step; it was actor → process                                                                |
| `step_invokes_behavior`    | step → behavior |                                                                                                           |
| `step_leads_to_step`       | step → step     | `label`, nullable: what the user saw after the first step, where it tells the branches apart (R13.5)      |
| `process_starts_with`      | process → step  | one or more                                                                                               |
| `process_ends_with`        | process → step  | one or more                                                                                               |
| `path_illustrates_process` | path → process  |                                                                                                           |
| `path_visits_step`         | path → step     | `order`, counting from 1, a step visited twice being visited twice; `text`, the step as the test words it |

`process_invokes_behavior`, and `performs` from an actor to a process, go:
both follow from the steps. `process_governs_rule` stays, unwritten
(R13.7). This is the one contract change this parser asks for (section 2):
the system model's elements, relations and ids, and what reads the
relations it replaces, the SPA's exploration and the design docs among
them. It lands before R13.

A branch is a step with more than one next step, and a loop is a step a
path visits again. The paths keep what the merge cannot: which test walked
which way, and each step in the test's own words.

**Decided (30 November 2026): a process spec is told in a DSL and holds no
tag.** The DSL is the project's own few lines, as that of a block and a
step spec is (section 7.2), and `examples/claims-ts` has one (`test/dsl`,
with the contract it is used on in `test/contract`). It was
amended the same day, after a comparison with the Screenplay pattern of
Serenity BDD, whose actors are handed tasks that are values
(`toby.attemptsTo(AddItem.called(…))`): a step is a value too, a role
holds only its own interactions, a `Given` may hold a step, and a path may
share a leg (decisions 25 to 29).

```ts
/** An employee takes days off, and the employer has the last word. */
manualProcess('Take leave', () => {
  /** The employer grants the days asked for. */
  path('take a vacation', async () => {
    const filed = await annaFilesAWeekInJuly();
    Then('it waits for the employer', () => { … });

    const inbox = done(
      await When('Marta looks at every request', marta.get.allRequests()),
    );
    Then("Anna's is the one waiting", () => { … });

    const decided = done(
      await When(
        'Marta accepts it',
        marta.do.decide(only(inbox).id, { outcome: 'accepted' }),
      ),
    );
    Then('the days are granted', () => { … });
    …
  });

  /** Plans change before the employer has answered. */
  path('change plans before the employer answers', async () => {
    const first = done(
      await Given('next week, which Anna has filed', anna.do.file(NEXT_WEEK)),
    );
    const withdrawn = done(
      await When('she withdraws it', anna.do.withdraw(first.id)),
    );
    …
    await Then('both are hers to see, the withdrawn one and the new', async () => {
      const own = done(await anna.get.ownRequests());
      …
    });
  });

  refusal('the employer files a request', async () => {
    const filed = await When(
      'Marta files a week for herself',
      marta.cannot.file(NEXT_WEEK),
    );
    Then('the application has no such thing for her', () => { … });
  });
});

/** A leg: where two of the paths start, told once. */
async function annaFilesAWeekInJuly() {
  return done(
    await When('Anna files a week in July', anna.do.file(A_WEEK_IN_JULY)),
  );
}
```

It is in two parts (decision 30). `test/dsl` is what a spec is told with
and names no application: it imports the test runner and nothing else, and
could be a package, as e-nurt's step helpers are. Its declarations carry
the tags, once for every spec of every contract. The steps are a module of
their own since 1 December 2026, when a step spec took them too
(section 7.2):

```ts
// test/dsl/process.ts
/** @noesis suite process */
export function manualProcess(name: string, paths: () => void): void { … }
/** @noesis test path */
export function path(name: string, walk: () => Promise<void>): void { … }
/** @noesis test refusal */
export function refusal(name: string, walk: () => Promise<void>): void { … }

// test/dsl/steps.ts
/** A call that reaches the behavior of `Block`. @noesis invokes */
export type Reaches<Block, Call> = Call & { readonly [reaches]?: Block };

/** One interaction by one person, not yet made: taken when it is awaited. */
export class Step<Answer> implements PromiseLike<Answer> { … }

export function Given<Answer>(state: string, step: Step<Answer>): Promise<Answer> { … }
export function When<Answer>(action: string, step: Step<Answer>): Promise<Answer> { … }

// test/dsl/actors.ts
/** What someone acting as `Name` does: the `Commands` among what the role `May`. @noesis actingAs */
export type Does<Name extends string, Commands, May extends PropertyKey> = {
  readonly actor: Name;
} & Pick<Commands, Extract<May, keyof Commands>>;

/** What the application does not let someone acting as `Name` do or see. @noesis actingAs */
export type Cannot<Name extends string, Interactions, May extends PropertyKey> = {
  readonly actor: Name;
} & Omit<Interactions, May>;

export interface Actor<Name extends string, Commands, Queries, May extends PropertyKey> {
  readonly do: Does<Name, Commands, May>;
  readonly get: Gets<Name, Queries, May>;
  readonly cannot: Cannot<Name, Commands & Queries, May>;
}

/** Someone acting as `name`, who `may` make those of the interactions. */
export function actor<…>(name, may, commands: Takes<Commands>, queries: Takes<Queries>): Actor<…> { … }
```

`test/contract` is the application's side: the interactions in the words
of the domain, each naming the behavior it reaches, the roles, and how an
actor's step is carried out by a driver. It holds no tag:

```ts
// test/contract/leave-requests.ts
export interface Commands {
  /** Decide a waiting request. */
  readonly decide: Reaches<
    DecideRequestHandler,
    (id: string, decision: DecisionInput) => Step<Outcome<RequestView>>
  >;
  …
}

/** Who does what: the interactions open to each role. */
export const ROLES = {
  Employee: { role: 'employee', may: ['file', 'withdraw', 'resubmit', 'ownRequests', 'allowance'] },
  Employer: { role: 'employer', may: ['decide', 'allRequests'] },
} as const satisfies Record<string, { role: Role; may: readonly Interaction[] }>;

// test/contract/actors.ts
/** A person acting as `Name` on the leave requests. */
export type Actor<Name extends RoleName> = Acting<Name, Commands, Queries, Open<Name>>;

/** `person`, acting as `name` on `app`: the role must be the one they hold. */
export function actor<const Name extends RoleName>(app: LeaveRequests, person: PersonAggregate, name: Name): Actor<Name> {
  …
  return acting<Name, Commands, Queries, Open<Name>>(name, may, {
    file: (period) => app.file(person, period),
    …
  }, { … });
}
```

`Gets` is `Does`'s twin over the queries. `anna` is the contract's
`Actor<'Employee'>`, so `anna.do` is a
`Does<'Employee', Commands, 'file' | 'withdraw' | …>`: the tagged alias is
the DSL's, and the role is its first argument, as the block is `Reaches`'s.
Her members make steps that call the contract's driver as Anna. What the
scan reads:

| In the spec                                                                         | Is                                                                                                      |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| a call of a function tagged `@noesis suite process`                                 | a process: the title its name, the JSDoc on the call its description                                    |
| a call of a function tagged `@noesis test path`, in such a suite                    | a path: the title its name, the JSDoc on the call its description                                       |
| a call of a function tagged `@noesis test refusal`                                  | something the application does not let a person do: read as a path is, nothing in the model yet (R13.7) |
| a `Given` or a `When` step of a path, in source order                               | a visit: its text the visit's `text`                                                                    |
| the call that is the step's second argument                                         | the one interaction of the visit                                                                        |
| the member that call calls, typed by an alias tagged `@noesis invokes`              | the step's behavior: the one behavior of the block the alias's first argument names                     |
| that call's receiver, typed by a type tagged `@noesis actingAs`                     | the step's actor: the type's first argument, a string literal                                           |
| the actor and the member together                                                   | the step, one per pair in a process: `marta.do.decide` twice is one step visited twice                  |
| the first sentence of the member's JSDoc                                            | the step's name                                                                                         |
| the `Then` after a visit                                                            | what the user saw: the label of the edge that leaves the visit, where it is kept                        |
| a call, in the path's body, of a function of the spec's file whose body holds steps | a leg: its steps, read in place of the call                                                             |
| a member of the contract called anywhere else, such as inside a `Then`              | a check or an arrangement, and no step                                                                  |
| the first and the last visit of each path                                           | where the process starts, and where it may end                                                          |

**What `Given`, `When` and `Then` are in a process.** A `When` is the
user's move: one interaction, by the person whose `do` or `get` it calls. A
`Then` is the application's answer, what the user reads before choosing
the next move. A step forks one of two ways. On its outcome: after `Decide a
waiting request`, `returned` leads to `Resubmit a returned request` and
`accepted` to `Check the days left`, and the `Then` of each says which. On a
choice: after `File a request` the employee may withdraw, or the employer
list the requests or decide, and the answer is the same on every edge
(`it waits for the employer`): the next step says it all. So a label is
kept only where the edges leaving a step carry different answers (R13.5).

A `Given` that holds a step is a move made before the path's own begin
(decision 27): `change plans before the employer answers` is about the
withdrawing, and the filing is how things stood. It is a visit as a `When`
is, so the process still starts where the work starts, and a path need not
replay its beginning as a `When` to keep `process_starts_with` true.
Screenplay tells the two apart the same way, `wasAbleTo` beside
`attemptsTo`, and counts both as what the actor did.

**A question in a `Then` is a check** (decision 28). Screenplay keeps a
question (`actor.asksFor(…)`) apart from a task: asking changes nothing and
is no part of what the actor does. Here a query is a step when the person
chooses to look, `When('Marta looks at every request',
marta.get.allRequests())`, and a check when the spec looks for them:
`anna.get.ownRequests()` inside the last `Then` of `change plans` proves
both requests are hers, and `List own requests` is no step of `Take leave`.
Nothing new is read for it: only a `Given` or a `When` is a visit.

**Why a step is a value** (decision 25). In the DSL as first written a
`When` took a function, `When('…', () => anna.do.file(period))`, and the
step was the member its body first called. Nothing stopped a body from
calling two members, or two actors, and "first" was a rule of the parser's.
Now `anna.do.file(period)` answers a `Step`, the interaction not yet made,
and `Given` and `When` take a `Step` and nothing else: a promise, a
function or a second interaction does not compile. The parser reads one
argument, and what was a path dropped by R13.6 is an error in the editor.
The step is taken when it is awaited, so a `Then` asks its question with a
plain `await`. It also knows its role and its member when the spec runs,
and a path that fails says how far it got:

```
error: Expected it to go through, but it was refused

The way here:
  When Anna files next week (Employee: file)
  When Marta files too (Employer: file)
```

**What a role may do** (decision 26). Every role had every interaction:
`marta.do.file(…)` compiled, and the refusal was written with it. Now
`ROLES` says which interactions are open to which role, `Does` and
`Gets` hold those and `Cannot` the rest, so `marta.do.file`
does not compile and the refusal tries `marta.cannot.file(…)`. `Cannot` is
tagged `actingAs` as its twins are: the step of a refusal names its actor
and its behavior as any step does, which is what a relation from an actor
to what it may not do would be built from (open point 14). `actor()` also
checks the person against the role when the spec runs: Marta, the
employer, cannot be cast as an `Employee`.

**A leg** (decision 29) is a stretch of steps told once: a function
declared in the spec's own file whose own body holds step calls, called in
a path's body. The parser reads its steps in place of the call, in order,
legs called from legs too, and the path keeps no trace of the leg:
`take a vacation` and `correct a request the employer sent back` both
start with `annaFilesAWeekInJuly()`, and each visits `File a request`
first. It is what Screenplay composes tasks for (`Task.where(…)`), without
a kind of thing of its own. A scenario calls legs as a path does, since
1 December 2026 (decision 35): `annaHasAGrantedWeek()` of
`cancel-request.step.spec.ts` is the two `Given`s most of its scenarios
begin with.

**Why the actor is the receiver.** In `anna.do.file(period)` the actor is
the type of `anna.do`, one step from the call. As an argument,
`app.file(anna, period)` with `anna` typed `Persona<'Employee'>`, it would
be whichever argument has that type. `do` and `get` also say a command and
a query, as the model's block kinds do; a check that a `do` member reaches
a command's handler may follow.

**Why the tags stand on the DSL.** The spec then holds none, and neither
does a step of it, while the parser still interprets nothing but four tag
names, as it does five step names (section 7.2). `Reaches` names the block
by a type, so the compiler checks it and a rename follows it, where a
`@noesis invokes FileRequestHandler.handle` string is found stale only by
the next scan. `suite` and `test` make a project's own wrapper of a
runner's `describe` or `it` count as the runner's; e-nurt's e2e spec has
such an `it` (section 11.4).

**What `examples/claims-ts` gives.** Its three paths of `Take leave`
merged, the behavior ids assumed `behavior|requests.<Handler>.handle`:

```
manual_process|Take leave   "An employee takes days off, and the employer has the last word."
  steps                           performed by   invokes
    File a request                Employee       FileRequestHandler.handle
    List every request            Employer       ListAllRequestsHandler.handle
    Decide a waiting request      Employer       DecideRequestHandler.handle
    Check the days left           Employee       FindAllowanceHandler.handle
    Resubmit a returned request   Employee       ResubmitRequestHandler.handle
    Withdraw a waiting request    Employee       WithdrawRequestHandler.handle
  starts with   File a request
  ends with     Check the days left, Decide a waiting request, File a request
  leads to
    File a request → List every request
    File a request → Decide a waiting request
    File a request → Withdraw a waiting request
    List every request → Decide a waiting request
    Decide a waiting request → Check the days left         "the days are granted"
    Decide a waiting request → Resubmit a returned request "it waits for Anna to correct it"
    Resubmit a returned request → Decide a waiting request
    Withdraw a waiting request → File a request
  paths
    take a vacation                            File → List every → Decide → Check the days left
    correct a request the employer sent back   File → Decide → Resubmit → Decide
    change plans before the employer answers   File → Withdraw → File

manual_process|Check the days left
  Check the days left   Employee   FindAllowanceHandler.handle   starts and ends with it
```

The first `File` of two paths comes from the leg and that of the third
from a `Given`. `File a request` has three ways out and one answer, so
none of them is labelled; `Decide a waiting request` has two answers, and
both are. The refusal's one step, `File a request` by an `Employer`, is
read and not written.

**In the code model.** Section 7.3's annotations, the `as` of a suite and
of a test among them, and three arguments more on a step; the parser
writes them only where the tags it reads are found, in a path, a refusal
and a scenario alike:

| Annotation            | Argument  | Value                                                                                                                                                                          |
| --------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `T:noesis.tests.step` | `member`  | a literal: the node id of the member the step's second argument calls, when that argument is a call of a member whose type is an instance of an alias tagged `@noesis invokes` |
| `T:noesis.tests.step` | `invokes` | a type: that alias's first type argument                                                                                                                                       |
| `T:noesis.tests.step` | `actor`   | a literal: the first type argument of that call's receiver, when its type is tagged `@noesis actingAs` and the argument a string literal                                       |

A step whose second argument is a function carries none of the three,
whatever its body calls. A test whose `as` is set has one more source of
steps: where its body calls a function declared in the same file whose own
body holds step calls, that function's steps are written in place of the
call, in order, and so on through the legs a leg calls; a leg that calls
itself is read once. The builder sees a flat list of steps and no leg.

The tags on the DSL are also annotations of their own nodes, as any tag
is; the vocabulary knows `suite`, `test`, `invokes` and `actingAs` and
gives them no role, so the builder does not report them.

**R13, new in the builder**, in the words of roles:

- **R13.1 A manual process** is a `suite` role whose `as` is `process`:
  `manual_process|<name>`, the name the role's `name`, the description its
  `description`, the source the file and lines where it is first read.
  Suites of one title, in one file or in several, are one process.
- **R13.2 A path** is a method whose `scenario` role's `as` is `path`,
  under a process's suite: `process_path|<process>.<name>`, the description
  the node's `documentation`, the source its location, and one
  `path_illustrates_process`. A path is no scenario (R12.1).
- **R13.3 Steps.** Each `scenarioStep` role of kind `given` or `when` in a
  path is a visit (`and` and `but` after one count as one more). Its step
  is its `actor` and its `member` within the process:
  `process_step|<process>.<name>`, the name the first sentence of the
  member's `documentation`, else the member's name, the source the
  member's location. Each step has one `process_contains_step`, one
  `performs` from `actor|<actor>` (one actor element per distinct name
  across behaviors, R9.5, and steps, its source the path where it is first
  read), and one `step_invokes_behavior` to the one behavior of the block
  `invokes` names.
- **R13.4 Visits.** Each visit is one `path_visits_step`, its `order` its
  place among the path's visits, counting from 1, its `text` the step's.
- **R13.5 Edges.** Two visits in a row give one `step_leads_to_step` from
  the first's step to the second's, one per pair across the process. A
  visit's answer is the text of the first `then` role after it, before the
  next visit; a visit with none has no answer. When the edges that leave
  a step carry two answers or more, each takes the answer of the visit it
  was first read from as its `label`; otherwise every label of that step
  is null. The first visit of each path gives one `process_starts_with` to
  its step, the last one `process_ends_with`.
- **R13.6 Dropped, with a diagnostic:** a process, path, step or actor
  whose name is no `ElementName`, or whose id another took first; a path
  under no process's suite; a whole path with a visit that has no
  `member`, `invokes` or `actor`, or whose `invokes` names a block of not
  exactly one behavior, since the graph would join steps the test did not.
  An edge whose visits give two answers keeps the first, and the
  diagnostic names the others. A test under a process's suite that is
  neither a path nor a refusal is named in a diagnostic.
- **R13.7 Not written:** a refusal, of which the model has no place yet,
  though its step carries its `actor` and its `invokes` as a visit's does;
  `process_governs_rule`, since nothing in a test says which rule the
  actor keeps by hand.

Only a process spec names an actor of a step. A scenario names none, and
production code in e-nurt names no actor; the `actor` tag on a method or a
type (R9.5) stays in the vocabulary for parity with C# and Java.

| Option                                                                              | For                                                                                                            | Against                                                                                                    |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| **A DSL whose types say the step's actor and behavior, the step a value** (above)   | no tag in a spec; the compiler checks the block, the role and that a step is one interaction; a rename follows | the DSL's wrappers, one line per interaction, and four tags; the parser reads types beyond a call's target |
| The same DSL, the step a function whose body is walked (the morning of 30 November) | any project's `When` helper serves                                                                             | two interactions in one step compile; which call is the step is a rule of "first"                          |
| Every role holding every interaction (`Does<Name> extends Commands`)                | no `ROLES`, no `Cannot`                                                                                        | `marta.do.file` compiles; the role is a label the compiler checks nothing by                               |
| `@noesis actor` on the test, `@noesis invokes` on each `When` (29 November)         | nothing to build                                                                                               | a string a step, stale until the next scan; no actor of a step                                             |
| `@noesis invokes` on the methods of the contract the specs are written against      | one tag an interaction, for every spec and layer                                                               | a string; the actor still a tag on the test                                                                |
| The person as an argument, `app.file(anna, …)`, `anna` a `Persona<'Employee'>`      | the contract unchanged                                                                                         | which argument is the person: a rule of place or of type                                                   |
| A process as the behaviors it calls, in order (the contract of 29 November)         | no contract change                                                                                             | the four losses above                                                                                      |
| A tag a step for the label of a branch (`@noesis outcome returned`)                 | exact                                                                                                          | a tag in a spec, for what the `Then` already says                                                          |
| A leg as a kind of its own, tagged on its declaration                               | a leg in any file; a name for it in the model                                                                  | a fifth tag, and an element nobody asked for; the file's own functions serve until a project needs more    |

**Limits.**

- A step is its actor and the member called. One actor calling one member
  with two meanings is one step; a member each is the way out.
- The graph is the paths written, merged: an edge no test walks is not
  there, and a step is an end because a test stops there.
- A path may walk two of the things a process is about: `change plans`
  files, withdraws and files again, and the merge draws
  `Withdraw a waiting request → File a request`. It is kept: a process is
  the user's work, not one request's life.
- A step a test takes on the way (`List every request` between filing and
  deciding) forks from the step before it. A look that only checks goes
  inside a `Then`, where it is no step.
- A label is prose, and two paths may word one answer two ways; the first
  is kept. A fork on a choice is labelled too when its paths happen to
  read different answers after the step they share.
- The scan takes the actor's name at its word. That the person holds the
  role is the DSL's to check, as `actor()` of `examples/claims-ts` does
  when the spec runs; that a role holds only its own interactions is the
  DSL's types' (`ROLES`), and the scan reads neither.
- Nothing in the model tells a visit made by a `Given` from one made by a
  `When` (open point 17).
- Visits are read in the path's own body and in the legs it calls, and a
  leg is a function of the spec's own file: steps in a helper of another
  module, or in a hook, are not read (open point 18).
- A step is read only where it is handed to `Given` or `When` as a call. A
  step kept in a variable first, or made inside a function, has no
  `member`, and its path is dropped (R13.6).

### 7.9 Tests the parser reports

Decided 29 November 2026: a test that cannot be a scenario or a process is
logged, so that it can be rewritten; it was passed over silently before.
The parser writes one diagnostic each, of severity `info`, source `parser`,
at the test's call:

| Code     | When                                                                                                                   |
| -------- | ---------------------------------------------------------------------------------------------------------------------- |
| `NS1101` | a test whose own body holds no step call                                                                               |
| `NS1105` | a test with step calls told by a runner's own `it` or `test`, which is no scenario since 1 December 2026 (section 7.2) |
| `NS1102` | a test whose title is no string literal (`it(each.name, …)` in a loop)                                                 |
| `NS1103` | a parameterised test (`it.each`, `test.each`): one node, a title per row                                               |
| `NS1104` | a step call whose text is no literal or template, or is empty                                                          |

The test is still a node with its edges; only the system model has nothing
of it. A `todo` or a `skip` is not reported. `--no-tests` writes neither the
nodes nor the diagnostics. The scan log counts them per code, and names the
files at debug level.

## 8. What changes in the service

| Change                                                                                                                                                                                                                                                                                                          | Where                                                             |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `TypeScriptParserSettings` (`language`, optional `command`, `projects` and `installHint`)                                                                                                                                                                                                                       | `app/scanners/scanner-settings.repository.ts`                     |
| `TypeScriptParser`                                                                                                                                                                                                                                                                                              | `adapters/out/scanners/code-parsers/`, `boot/code-parsers.ts`     |
| `TYPESCRIPT_VOCABULARY`: the roles of sections 6 and 7; `string`, `number` (decimal), `bigint`, `boolean`, `Date`; `Array`, `ReadonlyArray`, `Set`, `Iterable` as collections; `Map`, `Record` as dictionaries; `Promise` looked through                                                                        | `system-model-builders/typescript.vocabulary.ts`                  |
| `AnnotationRole` gains `suite`, `scenario` and `scenarioStep`; the tags the parser reads off a spec's DSL (`invokes`, `actingAs`) have no role; the role arguments gain the block of a behavior (`of`) and those of section 7.3; the vocabulary maps `inAdapter` and `outAdapter` to the kinds the contract has | `system-model-builders/vocabulary.ts`, `typescript.vocabulary.ts` |
| The scan log counts the parser's test diagnostics (section 7.9) by code                                                                                                                                                                                                                                         | `app/scanners/scan-log.ts`, its adapter                           |
| The schema version guard reads a fourth declaration                                                                                                                                                                                                                                                             | `test/unit/code-model-schema.spec.ts`                             |

Four rule changes, all in the builder, and one contract change, the
process steps and paths of section 7.8. Each is written
on facts of the code model and names no language; the C# and Java models
hold none of these facts, so their system models stay as they are.

### 8.1 `typeAlias` as a building block

`BLOCK_TYPE_KINDS` is `class`, `struct`, `interface`, `enum`. A tagged
`type Line = {…}` must be one too, or the commonest way to write a value
object or a command in TypeScript yields nothing.

### 8.2 Free functions as behaviors (R9.12)

**The code model can say it.** A free function is a `method` node of kind
`function` that its namespace contains (the model document's own example),
with its signature, its file and its annotations; an annotation argument may
be a type reference. Schema 1 does not change. What refuses a function
today is the builder: R9.1 reads the `method`-kind methods a block contains,
and R9.11 drops a `behavior` role on anything else.

**R9.12, new.** A `function` method that a namespace contains is a behavior
of a block:

1. of the block its `behavior` role names in `of`, wherever the function is
   declared; else
2. when it is `public`, declared and not excluded: of a block declared in
   **its own file**, which is the file's only block, or, when the file
   declares several, the one that types the function's first parameter.

A function that is the `declaredOn` of an implementation of the block's
member (section 5.5) is the block's factory and no behavior by the second
case: `fileRequestHandler` gives `FileRequestHandler` its `handle`, and its
parameters are the ports it closes over, not a use case's inputs.

Otherwise it is no behavior, and R9.11's diagnostic is given when it carries
a `behavior` role. The rest is as for a method: `behavior|<block
path>.<name>`, the name by R9.2, a function and a method of one name
collapsing as overloads do (R9.3), inputs and output by R9.6 and R9.7 with
every parameter an input, calls by section 11.

The second case is R9.1 read for a language whose unit is the file: the
functions a file exports beside its block are what a class would hold as
public and static methods.

| Workaround considered                                              | Why not                                                                                              |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| the parser writes `CONTAINS` from the block's type to the function | states a nesting the code does not have; the builder would need nothing, at that price               |
| a synthetic type per file that holds its functions                 | the model document rules it out: a free function "hangs off its namespace, not off a synthetic type" |
| the first parameter as `extensionReceiver`                         | says the code declares a receiver; only `function f(this: Order)` does                               |

Not covered: a use case written as a function with no type of its own has
no block to belong to (an interface or a class makes one), and a function
returned by a factory is a closure, not a node. A handler, an object
literal returned under a named type, is covered by section 5.5 and needs
nothing of R9.12.

### 8.3 Rules and scenarios (R12)

Section 7.5. `rules` and `scenarios` stop being empty lists in
`build-system-model.ts`; the removed binding of `b38267fd` is the starting
point for the code, with test nodes where it had feature files and step
definitions. No Gherkin package returns.

### 8.4 Manual processes (R13)

Section 7.8. First the contract: `process_step` and `process_path` in
`element-id.ts` and `system-model.ts`, the relations of section 7.8 in
place of `process_invokes_behavior` and of `performs` to a process, and
what reads them (the SPA's exploration, search and design docs, the design
doc skills). Then the builder: `manualProcesses` stops being an empty list,
and `collectActors` takes the actors of steps beside those of behaviors.
R9.5's sentence "manual processes are never scanned" goes.

Documents that follow: `code-model-to-system-model.md` (R9.5, R9.12, R12,
R13, the vocabulary table), `docs/arch/code-model.md` (the TypeScript notes
of sections 5.3 and 5.5, test nodes), `docs/arch/ARCHITECTURE.md` (a scan
gives rules, scenarios and manual processes for TypeScript).

## 9. Tests, skill and release

- **Golden model.** `code-parsers/typescript/test/fixtures/ts-syntax`, one
  file per topic as `java-syntax` has (computed aliases, free functions and
  a test file among them), and `ts-syntax-other`, the package it reaches
  across a boundary; the model files under `test/golden/`, rewritten with
  `NOESIS_UPDATE_GOLDEN=1 bun test`; a broken fixture that must still yield
  a model.
- **Facts.** One test file per topic (types, members, computed members,
  inheritance, generics, invocations, bodies, tests, namespaces, the other
  package, the manifest), mirroring the `*FactsTest` classes.
- **Schema.** `code-model-schema.spec.ts` parses the golden files with the
  strict zod schema.
- **Service.** `test/fixtures/typescript/shop`, the shop fixture's rules in
  TypeScript with its tests and its committed `code-model/`; builder specs
  for R9.12, R12 and R13 over hand-built code models; a unit spec over a
  fake tool and an end-to-end spec with the real one. The fixture writes
  its use cases as handlers (section 5.5) and holds one manual process.
- **Reference repository.** `apps/e-nurt` of e-nurt (section 11), scanned by
  hand at every step; no test of this repository depends on it.
- **Example.** `examples/claims-ts`, built on 30 November 2026 ahead of the
  parser: e-nurt's leave requests cut down to one module, a Hono backend, a
  React page, a store in memory and a fake sign-in, tagged as section 6
  says. Its tests are of three kinds (a block, a step, a process), all
  told in the DSL of its `test/dsl` since 1 December 2026, and its step and
  process specs are written once against a contract and run at three
  layers, the handlers, HTTP and the page. Its README lists what is in it
  for the parser to meet.
- **Plugin.** A `setup-typescript-scanner` skill: add the `devDependency`,
  write the settings, tag the domain code, add the DSL of sections 7.2 and
  7.8 where a project has none, prove it with a scan. An
  `implement-typescript` skill, the twin of `implement-java-spring`, is a
  later piece of work; section 7.2 is the test layout it would write.
- **Release.** npm on `ts-v*` tags, with a compatibility table in the
  parser's README as `parser-compatibility.md` asks. Not before TypeScript
  7.1.0 is stable (section 3.3).

Seven steps, each a pull request that leaves `bun run ci` green, built on
the pinned `typescript@7.0.2` (section 3.3).

1. the package, artifact discovery and the declaration pass, with tags and
   computed members, those of a handler alias among them;
2. the body pass, with stubs, diagnostics, the file's top-level code and
   the methods of typed object literals (section 5.5);
3. the test pass: test nodes, suites, step calls, the wrappers tagged
   `suite` and `test`, functions and aliases alike, a rule's `kind`, a
   behavior suite's and a step's `member` and `invokes`, a step's `actor`,
   the legs of a path and of a scenario, the diagnostics of section 7.9;
4. the service's settings, adapter and vocabulary (the adapter kinds of
   section 6.1 among its roles), `typeAlias` blocks and R9.12;
5. R12 in the builder, and the documents of section 8.3;
6. the system model's process steps and paths, then R13 in the builder;
7. the skill, the example and the release workflow, with the move to
   TypeScript 7.1.x once it is stable.

## 10. Decisions

Taken on 25 November 2026:

1. **Engine.** The TypeScript 7 native API.
2. **Markers.** JSDoc tags.
3. **Free functions are behaviors**, without a change to the code model.
   Schema 1 carries them; the builder gains R9.12 (section 8.2).
4. **Computed members**: an alias such as `z.infer<typeof OrderSchema>` gets
   its properties from the checker (section 5.4).
5. **Tests are scanned**, and rules and scenarios come from them
   (section 7).

Taken on 26 November 2026, with the samples of section 7.2:

6. **The test layout.** A scenario's steps are calls of `Given`, `When` and
   `Then` that take the step's text and its body. Step comments, this
   document's first answer, are not read.
7. **Rules come from the structure.** The suite around a scenario is its
   rule. (By its place; by its tag since decision 31.)
8. **The suite above a rule names its behavior**, by the behavior's
   identifier. The system model has no feature: a behavior governs rules
   and scenarios illustrate them, and the test says the same. The call walk
   of the `When` step and the reading of routes, which this document had,
   are gone (section 7.4). (The identifier in a title is replaced by
   decision 34.)
9. **A rule states its kind**, one of the six of the system model. There
   is no default kind. (First in a `@noesis rule <kind>` tag; replaced by
   decision 13.)

Taken on 29 November 2026, with e-nurt as the reference repository
(section 11):

10. **Tags now, conventions later.** The first version reads `@noesis`
    tags only; rules stated once in the settings may follow (section 6).
11. **A use case is a block of its own**: the handler's alias, with the
    behavior `handle` (section 5.5).
12. **A block's tag stands on the type**, never on the schema value of the
    same name (section 6).
13. **A scenario carries no tag.** The behavior, the rule and the
    rule's kind are said by suites: the behavior's suite, and in it the
    rule's, whose title opens with the kind (section 7.2). The flat suites
    e-nurt has today are rewritten to this layout. (No tag still; the
    suites are the DSL's since decision 31.)
14. **A manual process** is work in which the user meets the application
    more than once and decides each next step and what to enter; one step
    is enough. (A test that names an actor was one; replaced by
    decision 22.)
15. **The first scan is `apps/e-nurt`**, the other workspaces of e-nurt
    left out (section 11).
16. **Tests that are no scenario are logged** by the parser, among them
    the parameterised ones and those with a computed title, which e-nurt
    will rewrite (section 7.9).
17. **No release before TypeScript 7.1 is stable** (section 3.3).
18. **A rule's title opens with its kind**: `<kind>: <name>` in the rule's
    own suite, not a suite for the kind (section 7.2). Replaced by
    decision 32.
19. **A step of a manual process names its behavior in a tag**,
    `@noesis invokes <behavior>`, on the `When` step's statement. Replaced
    by decision 22.
20. **An external system is an actor**, for now, named in a process spec
    as a person is; the adapters and ports of section 6.1 are the blocks
    that connect to it, not the system. A kind of element of its own may
    follow (section 6.1).

Taken on 30 November 2026, over `examples/claims-ts`:

21. **A manual process is a graph of steps**, and each test is a path
    through it, as a scenario is an example of a rule. The system model
    gains `process_step`, `process_path` and their relations, in place of
    `process_invokes_behavior` and of `performs` to a process
    (section 7.8).
22. **A process spec is told in a DSL and holds no tag.** A suite of a
    function tagged `@noesis suite process` is the process, a test of one
    tagged `@noesis test path` a path and `@noesis test refusal` nothing;
    a step's behavior is in the type of the member it calls (`Reaches`,
    tagged `invokes`), its actor in the type of the receiver (`Does` and
    `Gets`, tagged `actingAs`): `anna.do.file(period)`. (Extended by
    decisions 25 and 26.)
23. **A step is its actor and the member called**, within a process; a
    behavior at two steps of a path is one step visited twice, a loop.
24. **The `Then` after a visit labels the edge that leaves it**, kept
    only where the edges leaving a step carry different answers.

Taken later on 30 November 2026, after comparing the DSL with the
Screenplay pattern as Serenity BDD describes it (section 7.8):

25. **A step is a value.** A member of the contract answers a `Step`, the
    interaction not yet made, and a `Given` or a `When` of a process spec
    takes it as its second argument: `When('…', anna.do.file(period))`.
    The parser reads the member that argument calls; a step whose second
    argument is a function is not read in a path.
26. **A role holds its own interactions.** `Does<Name>` and `Gets<Name>`
    have the members open to the role, and `Cannot<Name>`, tagged
    `actingAs` as they are, the rest; a refusal tries one of those. The
    DSL checks the person against the role when the spec runs.
27. **A `Given` that holds a step is a visit**, as a `When` is: what was
    done before the path's own steps is part of the process, and the
    process starts there.
28. **A question asked inside a `Then` is a check**, and no step. It
    follows from R13.3, and is said outright.
29. **A path may call a leg**: a function of the spec's own file whose
    body holds steps, read in place of the call. (A scenario's steps
    stayed in the test's own body until decision 35.)

Taken on 1 December 2026:

30. **The DSL names no application.** What a process spec is told with
    (`manualProcess`, `path`, `refusal`, `Step`, `Given`, `When`, `Then`,
    `Reaches`, `Does`, `Gets`, `Cannot` and the actor made of them) is one
    part, generic over a contract's commands, queries and roles; the
    contract, its roles and how a step is carried out is another. The
    tags stand on the first alone. The actor is the first type argument
    of the receiver's type, since `Does` has gained two more.

Taken later on 1 December 2026, over the block and step specs of
`examples/claims-ts` (section 7.2):

31. **A block and a step spec are told in a DSL**: `behavior`, in it
    `rule.<kind>`, in it `scenario`. A spec calls no `describe` and no
    `it`, and holds no tag; the tags stand on the DSL (`suite behavior`,
    `suite rule`, `test scenario`). The scan knows the three by those
    tags, not by a suite's place, so a suite of the runner's own around or
    between them says nothing.
32. **A rule's kind is in a type**, not in a title: the rule is told with
    a member of `rule` typed `Rule<Kind>`, and the kind is that alias's
    argument, one of the six, spelt as the model spells them.
33. **A runner's own `describe` and `it` tell no rule and no scenario.**
    There is one way to tell them; a test of the runner's own that holds
    steps is logged (`NS1105`). e-nurt's specs are rewritten to the DSL,
    not to nested suites.
34. **The behavior is a member of a type**: `behavior<Owner>('member', …)`,
    `Owner` the block, a class's static side, a module, or a contract
    whose member names the block it reaches (`Reaches`). The compiler
    checks the member, and the scan follows its node; no title is matched
    against a behavior's path. A step spec names its contract's member, a
    block spec the block.
35. **A step spec's steps are a process spec's.** Its `Given` and `When`
    take a `Step`, one interaction by one person, with the role's
    `cannot` for a refusal; a scenario calls legs as a path does. A block
    spec's steps take a function: a block is called, and nobody acts in a
    role.
36. **The DSL holds what the scan would only report**: a `rule` outside a
    `behavior` and a `scenario` outside a `rule` throw as the file is
    read, and a scenario whose `When` takes another member of the contract
    than its behavior fails when it runs.

Followed from the recommendation, not objected to: the standalone CLI as a
bun workspace, the type-only import of the model, one artifact per package,
the directory as the namespace, the `devDependency`.

Still open, each with the answer this document assumes:

1. **What the identifier is.** Settled by decision 34: there is none, the
   behavior is a member of a type.
2. **Rules of one title.** Under two behaviors of one module they are one
   rule, because a rule's id holds no behavior (R12.5).
3. **Deeper suites.** Settled by decision 31: a suite is known by its tag,
   and one with none says nothing wherever it stands.
4. **Step functions are known by name** (`Given`, `When`, `Then`, `And`,
   `But`), wherever they are declared. A tag on the helper's declaration
   would allow other names.
5. **R9.12's second case**: an exported function belongs to its file's
   block without a tag. Stricter would be the `of` tag only.
6. **The runners read**: `bun:test`, vitest, jest, `node:test`, mocha.
7. **A release on TypeScript 7.0.2.** The spikes show 7.0.2 is enough to
   build on, and the parser is built on it (section 3.3). Decision 17,
   taken before that was known, still holds the release until 7.1.0.
   Assumed: it stands. The alternative is to release on the pinned 7.0.2,
   whose API is under `unstable`, and to move to 7.1.x in a later release.
8. **A system the application only calls.** An actor reaches the model by
   performing a process (decision 20), and a system that drives nothing
   performs none. Assumed: it is not in the model; its port, an
   `external_integration`, stands where it would be (section 6.1). The
   alternative is the element kind of its own that decision 20 defers.
9. **The same behavior at two steps of a process.** Settled by
   decision 23: one step, visited twice.
10. **Where `invokes` stands.** Settled by decision 22: in the type of
    the member a step calls, written once in the DSL.
11. **A scheduled trigger** (`scheduled()` in e-nurt's `main.ts`). Assumed:
    not in the first version; it is a method of an object literal typed by
    a library's interface, which section 5.5 leaves alone.
12. **A scenario that is also a process.** Settled: never; a path or a
    refusal is no scenario, under whatever suites it stands (R12.1).
13. **Rules a process keeps by hand** (`process_governs_rule`). Assumed:
    not scanned (R13.7).
14. **A refusal in the model.** What an actor may not do is read and
    dropped (R13.7). Assumed: it stays out until the model has a place
    for it, such as a relation from the actor to the step refused. Since
    decision 26 the refusal's step names its actor and its behavior in
    types (`Cannot<'Employer'>`, `Reaches<FileRequestHandler, …>`), so the
    pair is in the code model the day the relation is.
15. **Two steps of one member.** A step is its actor and the member
    called (decision 23). Assumed: a project that needs two gives each its
    member; a tag that names a step is the alternative.
16. **The contract change against `es_view`.** The system model's schema
    was matched to `es_view` in PR #119. Assumed: steps and paths are
    added whether or not `es_view` has them; to check before step 6.
17. **A `Given` visit in the model.** A visit made by a `Given` and one
    made by a `When` are written alike (decision 27). Assumed: nothing
    needs to tell them apart; a flag on `path_visits_step` is the
    alternative.
18. **Legs beyond the spec's file.** Assumed: a leg is declared in the
    file that calls it (decision 29). e-nurt's process specs will say
    whether legs shared by several files are needed, and then whether a
    module's functions are followed or a leg gets a tag.
19. **The runner's title of a behavior.** It is the member's name alone
    (`file`, `decide`, `handle`), since a type leaves nothing at runtime
    (decision 34). Assumed: enough, the file's name above it; a step spec
    names its contract's member, which reads better than nine `handle`s.
    The alternative is a label the DSL takes beside the member, a string
    nothing checks.
20. **A block spec's steps.** They take a function, the one place a step
    is no value (decision 35). Assumed: it stays, a block having no actor
    to make a `Step` of. The alternative is a value of another kind for a
    plain call, which would wrap each call and name nothing the scan
    reads.
21. **e-nurt's step specs.** They call handlers through helpers of their
    own and have no contract. Assumed: they name the handler's alias
    (`behavior<FileRequestHandler>('handle', …)`) and keep steps that take
    a function, until e-nurt has a contract to make steps of.

## 11. The reference repository: e-nurt

`apps/e-nurt` of the e-nurt repository (bun workspaces, TypeScript 7.0.2,
`bun:test`) is the first repository to scan: a React SPA and a Hono backend
in one package. Read on 29 November 2026; nothing was run against it.

### 11.1 What the code declares

| In `apps/e-nurt`                                                                                     | Count                          | In the model                                                                            |
| ---------------------------------------------------------------------------------------------------- | ------------------------------ | --------------------------------------------------------------------------------------- |
| `app/backend/core/<module>/{domain,application}`                                                     | 11 modules                     | a module per `<module>`, by the settings below                                          |
| `application/<use-case>.ts`: `type XHandler = Handler<In, Out>` and a factory returning `{ handle }` | 65                             | an `applicationService` block and its `handle` behavior (section 5.5)                   |
| the handler's input: a zod object, a union or an interface                                           | one per handler                | a `command` or a `query`, by its tag; nothing in the code says which                    |
| `domain/<x>.ts`: `XSchema` and `type X = z.infer<typeof XSchema>`                                    |                                | an `aggregate` or an `entity`, by its tag; its state the computed members (section 5.4) |
| branded zod schemas with factories (`PayslipId`, `Grosze`)                                           | 13                             | `valueObject`                                                                           |
| `domain/<x>.repository.ts`: `interface XRepository`                                                  |                                | `repository`; the `XD1Repository implements` it needs no tag                            |
| `IdentityProvider`, `Directory`                                                                      |                                | `externalIntegration`                                                                   |
| `RequestEventSchema`, one schema whose `type` is an enum of ten                                      |                                | one `event` block; the ten are values, not types                                        |
| rule functions (`vacationAssessmentOf`, `*Violations`) in `<kind>-rules.ts`                          | 9 files                        | nothing: a rule of the system model comes from a test                                   |
| specs in `test/`, apart from the sources                                                             | 71 files, 171 suites, 3 nested | scenarios once they are told in the DSL (decision 31)                                   |
| `Given`, `When`, `Then` of `@e-nurt/spec-steps`, their text a literal by a lint rule                 | every spec but two files       | steps, as they are                                                                      |
| `@noesis` tags, decorators                                                                           | 0                              |                                                                                         |

Counts of tests are of the whole repository where the table does not say
otherwise: 934 tests, 2 of them with a `.` or a `|` in the title (no
element name), 16 suites with one (`the rules of art. 174`), 24 `it.each`.

### 11.2 Settings

```json
{
  "parser": { "language": "typescript", "projects": ["apps/e-nurt"] },
  "namespacePartsToSkip": [
    "e-nurt.app.backend",
    "core",
    "domain",
    "application"
  ],
  "namespacesToExclude": []
}
```

`core/requests/application/file-request.ts` is in
`N:e-nurt.app.backend.core.requests.application` and so in the module
`requests`; `core/requests/domain/approval/` is `requests.approval`, and
`adapters/out/entra/` is `adapters.out.entra`. The
other workspaces are not parsed: what `apps/e-nurt` reaches of
`@e-nurt/hr-contract` is a stub of a library artifact. `projects` is the
`--projects` of the command line (section 4.1), new in the settings.

The package has six `tsconfig` files for one tree (`app`, `worker`, `node`,
`infra`, `test`, `store`), the `#backend/*` and `#ui/*` paths in the one
that references them, and a generated `app/ui/routeTree.gen.ts`. Section
5.1's union of projects is what reads it. Assumed, to confirm in step 1: a
file is bound in the project whose `include` names it (the backend in
`worker`, the specs in `test`), and one that only imports reach in the
project that reaches it.

### 11.3 Tags

```ts
/** @noesis aggregate */
export type EmployeeRequest = z.infer<typeof EmployeeRequestSchema>;

/** @noesis valueObject */
export type PayslipId = z.infer<typeof payslipIdSchema>;

/** @noesis command */
interface FileRequest {
  request: NewEmployeeRequest;
  viewer: Identity;
}

/** @noesis applicationService */
export type FileRequestHandler = Handler<FileRequest, Filed>;

/** @noesis repository */
export interface RequestsRepository { … }

/** @noesis event */
export type RequestEvent = z.infer<typeof RequestEventSchema>;

/** @noesis externalIntegration */
export interface IdentityProvider { … }

/** @noesis outAdapter */
export class EntraIdentityProvider implements IdentityProvider { … }

/** @noesis inAdapter HR events API */
export interface HrDeps { … }
```

The scan then has the command `building_block|requests.FileRequest`, the
application service `building_block|requests.FileRequestHandler` and
`behavior|requests.FileRequestHandler.handle`, which a suite names as
`FileRequestHandler.handle`. The service is not renamed to `FileRequest` by
its tag: the command has that id (section 5.5).

### 11.4 Tests

Today, flat:

```ts
describe('filing a request', () => {
  it('files a vacation at the server instant, on the path HR then the director', …);
});
```

To be, by decisions 31 to 34, in place of the nested suites of the
runner's own that decision 13 asked for:

```ts
behavior<FileRequestHandler>('handle', () => {
  rule.stateChange('a filed vacation waits on the path HR then the director', () => {
    scenario('files a vacation for a working week', async () => {
      const request = await When('the employee files a vacation for a working week', () => filed());
      Then('it is submitted in their name, on the path HR then the director', () => { … });
    });
  });
});
```

e-nurt has no contract its specs are written against, so a spec names the
handler's alias and its steps take a function, as a block spec's do (open
point 21).

What a scan of e-nurt would report until then: every test, told as it is
by the runner's own `it` (`NS1105`, or `NS1101` where it holds no step);
the 24 parameterised tests and the tests titled in a loop (`NS1103`,
`NS1102`); the tests with a `.` in the title.
The e2e spec declares an `it` of its own around `test`, which is no
runner's declaration: its stories are calls of a local function, and the
one `test` call inside it has a computed title (`NS1102`).

The lint rule this section proposed, to hold the layout of two suites
around a test, has nothing left to hold: the compiler checks the behavior
and the kind, and the DSL the nesting (decision 36). One rule could still
forbid `describe` and `it` in a spec file.

## Sources

- TypeScript 6.0 announcement, devblogs.microsoft.com/typescript/announcing-typescript-6-0
- TypeScript 7.0 announcement, devblogs.microsoft.com/typescript/announcing-typescript-7-0
- "API status as of 7.1 beta", github.com/microsoft/TypeScript/issues/64709
- The npm registry, `typescript` dist-tags, publish times and the exports of
  `7.1.0-beta`, read on 25 November 2026
- `node_modules/typescript` 7.0.2 of this repository: `package.json` exports
  and `dist/api/sync/api.d.ts`, and the spikes of section 3.2
- `docs/plans/rules-and-scenarios-from-feature-files.md` and commit
  `b38267fd`, for the R12 the service had
- The sample tests of 26 November 2026, for the test layout of section 7.2
- `apps/e-nurt` of the e-nurt repository at `8460692`, its `AGENTS.md`
  files and `packages/spec-steps`, read on 29 November 2026, for sections
  5.5, 7.8, 7.9 and 11
- The npm registry's `typescript` dist-tags, read again on 29 November 2026
- The fourth spike of section 3.2, run on 29 November 2026 on this
  repository's `typescript@7.0.2` and Bun 1.4.4
- `plugins/claude-code/skills/implement-java-spring/references/testing.md`,
  for the comment layout section 7.6 sets aside
- `examples/claims-ts`, its process spec rewritten in the DSL of
  `test/dsl` on 30 November 2026, for section 7.8
- Serenity BDD, "Your First Screenplay Scenario" and "Screenplay
  Fundamentals", serenity-bdd.github.io/docs/tutorials/screenplay and
  serenity-bdd.github.io/docs/screenplay/screenplay_fundamentals, read on
  30 November 2026, for decisions 25 to 29
- The fifth spike of section 3.2, run on 30 November 2026 on
  `examples/claims-ts` with its `typescript@7.0.2` and Bun 1.4.4, and
  again on 1 December 2026 over the generic DSL
- `examples/claims-ts`, its block and step specs rewritten in the DSL of
  `test/dsl/spec.ts` on 1 December 2026, for sections 7.2 to 7.7, and the
  sixth spike of section 3.2, run on them the same day
