# Noesis .NET parser

A tool targeting .NET 10 (`net10.0`), `noesis-parse-csharp`, that reads a C# solution with Roslyn and
writes the common **code model**: one JSON file per project with every
namespace, type and member, the edges between them (containment, inheritance,
overrides, interface member mapping, invocations, member accesses, body-level
type uses) and stubs for the external symbols it reached. This README is
about building and running the parser.

The parser never fails because code does not compile: unbound names become
`unresolved` type references, unbound call sites become diagnostics, and a
project that cannot load becomes an empty model with the error.

The tool writes code model schema 2 (`ParseManifest.CurrentSchemaVersion`),
which the Noesis service in this checkout reads.

| Release                    | Writes   | What the schema adds                                            |
| -------------------------- | -------- | --------------------------------------------------------------- |
| unreleased (this checkout) | schema 2 | `specs`: the BDD specs of a project that references the toolkit |

Before schema 2 the tool wrote schema 1 and had no releases. The service
reads schemas 1 and 2.

## Layout

| Path                        | What it is                                                                                                   |
| --------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `src/Noesis.Parser.Model/`  | The schema as C# records, the canonical string grammar, the JSON codec and the file layout; language-neutral |
| `src/Noesis.Parser.CSharp/` | Roslyn: solution loading, the declaration pass, the body pass, the external closure                          |
| `src/Noesis.Parser.Cli/`    | The `noesis-parse-csharp` command: arguments, exit codes                                                     |
| `test/Noesis.Parser.Tests/` | xunit tests over the fixture solution, the golden model files under `golden/`, the command line              |
| `test/fixtures/`            | The C# syntax fixture solution the tests parse (see its README)                                              |
| `test/fixtures-broken/`     | A project with a syntax error and a missing reference; must still yield a model                              |

## Installing the tool

The service's `csharp` parser runs `noesis-parse-csharp` from the PATH, so
the tool is installed once, globally, from a package built here. From this
directory:

```sh
dotnet pack src/Noesis.Parser.Cli -c Release
dotnet tool install -g Noesis.Parser --add-source src/Noesis.Parser.Cli/bin/Release
noesis-parse-csharp --help
```

`~/.dotnet/tools` has to be on the PATH of the shell the service starts from
(the .NET SDK installer adds it). After a change to the parser, pack again
and reinstall; the version stays `0.1.0`, so `dotnet tool update` sees
nothing new:

```sh
dotnet pack src/Noesis.Parser.Cli -c Release
dotnet tool uninstall -g Noesis.Parser
dotnet tool install -g Noesis.Parser --add-source src/Noesis.Parser.Cli/bin/Release
```

## Commands

From this directory:

```sh
dotnet build                      # the parser and its tests
dotnet test                       # parses the fixtures once, then runs ~240 assertions and the golden comparison
NOESIS_UPDATE_GOLDEN=1 dotnet test --filter GoldenModelTests   # rewrite golden/ after an intended model change
dotnet run --project src/Noesis.Parser.Cli -- <path> --out <dir> --repository-root <repo>
dotnet pack src/Noesis.Parser.Cli                             # the `dotnet tool` package
```

Building and running the parser takes the .NET 10 SDK or later. Its tests
need the .NET 11 SDK, because the fixture solution targets `net11.0` and
C# 15. A repository the parser scans needs the SDK of its own target
framework installed, whatever the parser was built with. The parser runs on
the newest .NET runtime installed (`RollForward` `LatestMajor`): it runs the
source generators of the scanned projects, and those of the newest SDK load
only on its runtime. On an older one they fail without a word, and what they
generate is missing, such as the `public partial class Program` that a test
of an ASP.NET Core application needs for `WebApplicationFactory<Program>`.

The tests parse the fixture solution with `--no-restore`; building the test
project restores it first (`dotnet restore test/fixtures` by hand does the
same).

## Command line

```text
noesis-parse-csharp <path>...                  directory, solution or project(s)
  --out <dir>                                 output root (default `<repository-root>/.noesis/tmp/parser`)
  --repository <name> --revision <commit>     written into the manifest, supplied by the server
  --repository-root <dir>                     directory file paths are relative to (default: current directory)
  --configuration Debug|Release               MSBuild configuration (default Debug)
  --projects <glob,...>                       only these projects (by project name)
  --exclude-projects <glob,...>               skip these projects
  --tfm <moniker>                             target framework for multi-targeted projects (default: highest)
  --no-restore                                never run dotnet restore
  --cache <dir>                               reuse the model of every project whose inputs did not change (default: no cache)
  --verbosity quiet|normal|detailed
```

Exit code 0 when at least one project produced a model, 2 when none could be
loaded, 1 for invalid arguments. The output is `code-model/csharp/manifest.json`
plus one `<assembly>.code-model.json` per project under `--out`; the manifest
lists the files in scan order, which is a dependency order and the same on
every run and machine: the project with the fewest transitive project
references first, then by project name, then by the project file's path
relative to `--repository-root`. File paths inside the model are relative to
`--repository-root` too.

With `--cache` the parser keys every project by its inputs (sources,
options, references, the keys of referenced projects, the parser build
itself) and copies the cached model instead of compiling when the key is
known; a change in a project reparses it and every project that references
it. The cache holds up to three versions per project under
`<dir>/<assembly>/<key>.code-model.json.gz`, the least recently used
evicted; the server passes `.noesis/cache/parser/csharp`. Delete the
directory to force a full parse.

Without a solution file the parser takes every `*.csproj` under the directory
except `bin/`, `obj/` and `node_modules/`. When a project has no
`obj/project.assets.json` the parser runs `dotnet restore` for it first, the
only step that may touch the network.

## How it maps

The points below are how the C# parser fills the code model where the model
leaves a choice:

- **Locations** of types and members are the whole declaration (every part of
  a partial); a positional record property points at its parameter, a primary
  constructor at its parameter list. Namespace locations are Roslyn's: the
  name token of every level a declaration names, so `namespace A.B.C;` gives
  `A`, `A.B` and `A.B.C` a location each.
- **Compiler-synthesised members** (record members, default and copy
  constructors, delegate `Invoke`/`BeginInvoke`/`EndInvoke`) are emitted with
  `origin: 'generated'` and no locations; the top-level `Program` and
  `<Main>$` are `generated` with the compilation unit as location.
- **Extension blocks** (C# 14): every member is hoisted onto the enclosing
  static class under its own name; the block's type parameters come first in
  the hoisted member's `typeParameters` and are `!!n`, the member's own follow.
  Calls through the block member or through Roslyn's synthesised
  implementation method both target the hoisted id.
- **User-defined operators** are called like static methods: a unary, binary
  or compound expression, an increment and a conversion, written or implicit,
  each produce an `INVOKES` to the operator, with the whole expression as its
  site. An operator the language defines itself (`1 + 1`) produces none. The
  operators behind a tuple comparison and the `true`/`false` operator that
  `&&` and `||` call produce no `INVOKES` yet.
- **Delegate invocations** (`d()`, `d.Invoke()`) and the implicit conversion
  of a case value to a union (which runs the union's constructor for that
  case) produce no `INVOKES` yet; the delegate value itself is still an
  `ACCESSES`.
- **`IMPLEMENTS_MEMBER`** follows Roslyn's `FindImplementationForInterfaceMember`:
  when a base class member fills the slot, `from` is that base member even if
  a derived class overrides it. `IMPLEMENTS` includes the `IEquatable<T>` the
  compiler adds to records.
- **Primary constructors** are constructor nodes with
  `csharp.primaryConstructor`. A parameter the compiler captures into the
  type's state (the body of an instance method, accessor, expression-bodied
  member or finalizer uses it) carries `csharp.captured: true` in its own
  bag; one that only initializes a field or property, only goes to the base
  constructor, is only named by `nameof` or as a named argument, or is never
  used has no such key. A parameter that is captured and also initializes a
  member is marked: the compiler keeps both the member and the captured
  copy. A record's positional parameter is a property and is never captured.
- **Unions** (C# 15): a `union` declaration is a `struct` type node, as
  Roslyn's symbol reads it: it implements
  `System.Runtime.CompilerServices.IUnion`, and the compiler's constructor
  per case type, its parameterless constructor and its `Value` property are
  `generated` members. A class, struct or record the `[Union]` attribute
  marks keeps its own kind and its declared members. Both carry
  `csharp.union` in the bag (Roslyn's `ITypeSymbol.IsUnion`). The case types
  are ordinary types, contained by whatever declares them. The parser needs
  Roslyn 5.12 or later for the `union` keyword.
- **Readonly structs** carry `csharp.isReadonlyStruct` in the bag; `sealed`
  on an interface member is `final`.
- Function pointer references spell their convention as Roslyn does:
  `delegate* unmanaged[Cdecl]<int,void>`.
- **Dependency kinds** come from the restore output: a reference assembly is
  `platform` when its path runs through the targeting pack of a framework the
  project references (`project.frameworks.*.frameworkReferences` in
  `obj/project.assets.json`, so `packs/Microsoft.NETCore.App.Ref/` and a
  NuGet-downloaded `microsoft.netcore.app.ref/` classify the same); every
  other metadata reference is `library`, with its package when the assets file
  maps the path. Without restore output nothing is `platform`.
- **Workspace failures** carry no project id, so the project file is read off
  the MSBuild message (`...the file '/x/y/Broken.csproj'...`); a failure that
  names a project lands in that project's model, any other in the manifest.
