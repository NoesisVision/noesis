---
name: setup-dotnet-scanner
description: Set up Noesis scanning for a C# / .NET repository — install the noesis-parse-csharp tool the service runs, add the NoesisVision.Annotations package its domain code is annotated with, and write the "parser" of .noesis/settings.json — then prove it with a scan. Use when the user asks to set up, configure, enable or fix Noesis scanning for a .NET, C#, ASP.NET or solution-based project, when `scan_system_model` fails because .noesis/settings.json is missing or names no parser, or because `noesis-parse-csharp` cannot be run, or when the session start notice offers it.
argument-hint: [path-to-noesis-checkout]
---

# Set up Noesis scanning for a .NET repository

The Noesis service scans a C# repository with `noesis-parse-csharp`, a
.NET global tool it runs from the PATH: the tool loads the solution with
Roslyn and writes the code model the service builds the system model from.
The domain code carries the `NoesisVision.Annotations` attributes the
scanner reads (`[Aggregate]`, `[ValueObject]`, …). You install the
tool, add the package, write `{ "language": "csharp" }` as the `parser` of
`.noesis/settings.json` and prove it with a scan.

Ask before editing any project file, and show the user what you changed.

## Where things come from

| What                       | Where                                                                                                                     |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `NoesisVision.Annotations` | nuget.org                                                                                                                 |
| `NoesisVision.BddToolkit`  | nuget.org; brings `NoesisVision.TechToolkit` and the analyzers of specs                                                   |
| `noesis-parse-csharp` tool | not on nuget.org yet: packed from `code-parsers/dotnet` in the Noesis repository and installed globally from that package |

The Noesis repository is `https://github.com/NoesisVision/noesis`.

## Steps

1. **Read the settings.** If `.noesis/settings.json` exists, read it. When it
   already names a `parser`, tell the user and ask whether to replace it
   before going on. Keep its `namespacePartsToSkip` and `namespacesToExclude`.
   The file is strict: those two keys and `parser` are the only ones allowed.
2. **Find the code.** Look for `*.sln` or `*.slnx` at the repository root,
   else `*.csproj` files below it. The tool scans the repository root: with
   a solution there it loads that, without one every `*.csproj` outside
   `bin/`, `obj/` and `node_modules/`. With several solutions at the root it
   loads the first by name, and no setting picks another: tell the user
   which one that is. Note which projects hold domain code and which are
   tests or infrastructure.
3. **Check the SDK.** Run `dotnet --list-sdks`. The tool targets .NET 10, so
   it needs a .NET 10 SDK; the repository's own projects may target older
   frameworks. Tell the user if it is missing; do not install an SDK
   yourself.
4. **Install the tool.** Run `noesis-parse-csharp --help`. When it runs, go
   on. When it is not found, check `dotnet tool list -g` for `noesis.parser`:
   - Listed: the tool is installed but `~/.dotnet/tools` is not on the
     PATH the service inherits. Tell the user to add it to their shell
     profile and restart Claude Code, then stop here.
   - Not listed: ask the user for the path of a Noesis checkout (the
     argument, if given), or whether to clone
     `https://github.com/NoesisVision/noesis` into a directory they choose
     outside this repository. Then, with their agreement:

     ```sh
     cd <noesis>/code-parsers/dotnet
     dotnet pack src/Noesis.Parser.Cli -c Release
     dotnet tool install -g Noesis.Parser --add-source src/Noesis.Parser.Cli/bin/Release
     noesis-parse-csharp --help
     ```

     The version stays `0.1.0` across parser changes, so reinstalling means
     `dotnet tool uninstall -g Noesis.Parser` before the install line.

   The service started with this session's PATH: a tool that was not on it
   then is not found by a scan until Claude Code restarts. Say so when you
   had to install it or change the PATH.

5. **Add the package.** For every project that holds domain code, with the
   user's agreement:

   ```sh
   dotnet add <path/to/Project.csproj> package NoesisVision.Annotations
   ```

   It takes the latest version from nuget.org and respects central package
   management (`Directory.Packages.props`). When the repository restores
   only from feeds that do not mirror nuget.org (`<clear />` in a
   `nuget.config`), tell the user: the restore fails, and the scanner sees
   no attributes.

6. **Write `.noesis/settings.json`.** Create `.noesis/` if needed:

   ```json
   {
     "parser": { "language": "csharp" },
     "namespacePartsToSkip": ["MyCompany.ECommerce"],
     "namespacesToExclude": ["*.Tests.*"]
   }
   ```

   - `namespacePartsToSkip`: the namespace prefix every module shares and
     that says nothing about the domain, usually the company and product
     (`MyCompany.ECommerce` for `MyCompany.ECommerce.Sales.Pricing`).
     Propose it from the root namespaces of the projects and confirm with
     the user.
   - `namespacesToExclude`: patterns of namespaces to leave out of the
     model, where `*` stands for any number of parts. Propose the test
     projects (`*.Tests.*`) and purely technical ones the user names.
     Never exclude a specs project: the scan drops the rules, scenarios,
     manual processes and actors declared in an excluded namespace.

7. **Prove it.** Call `scan_system_model`. The first scan restores the
   projects' packages and loads MSBuild, so it takes a while; later ones
   reuse a cache under `.noesis/cache/`. On success, report what the model
   holds: its modules and how many building blocks it found. Before
   anything is annotated, the model has modules but no building blocks;
   say so, so an empty model does not look like a failure. On failure:
   `Cannot run noesis-parse-csharp` is step 4; anything else carries the
   end of the tool's output, so fix what it names and scan again.
8. **Tell the user what is next.** The scanner turns attributed types into
   building blocks: list the [attributes](#attributes) and offer to
   annotate the existing domain code, and to add [specs](#specs). Do not
   annotate the code or add specs as part of this setup.

## Specs

Rules, scenarios, manual processes and actors come from specs written with
the BDD toolkit: xunit v3 test classes whose static fields declare them and
whose test methods are their scenarios. The scan reads them from the code,
without running a test. The `write-dotnet-specs` skill writes them.

A specs project is an xunit v3 test project that references the toolkit:

```sh
dotnet add <path/to/Specs.csproj> package NoesisVision.BddToolkit
```

- The application project that holds the application services references
  `NoesisVision.TechToolkit`: a behavior of an application service is a
  public static method that returns its `UseCase<TInput, TOutput>`.
- The specs project is part of the solution the scan loads, and its
  namespace is not in `namespacesToExclude`.
- The toolkit's analyzers, `BDD101` to `BDD107`, make a spec the scan
  cannot read a compile error, so a specs project that builds is one the
  scan reads whole. A scenario or a step that names a declaration the scan
  dropped gets a diagnostic that says why.

## Attributes

From the `NoesisVision.Annotations` package, all in the namespace
`NoesisVision.Annotations.Logical` unless said otherwise. On a class, a
struct, an interface or an enum:

| Attribute              | Building block      |
| ---------------------- | ------------------- |
| `[Aggregate]`          | aggregate           |
| `[Entity]`             | entity              |
| `[ValueObject]`        | value object        |
| `[DomainService]`      | domain service      |
| `[ApplicationService]` | application service |
| `[Repository]`         | repository          |
| `[Factory]`            | factory             |
| `[Gateway]`            | gateway             |
| `[Provider]`           | provider            |
| `[Publisher]`          | publisher           |
| `[InAdapter]`          | in adapter          |
| `[OutAdapter]`         | out adapter         |
| `[TechnicalService]`   | technical service   |
| `[Command]`            | command             |
| `[Query]`              | query               |
| `[Event]`              | event               |
| `[Dto]`                | dto                 |

Each takes an optional name, except `[Command]`, `[Query]`, `[Event]` and
`[Dto]`. `[Behavior]` on a method marks a behavior, with
an optional name; a public method or operator of a block is a behavior
without it, except `==` and `!=`.
`[Definition("…")]` describes a block or a behavior. `[Layer("…")]` puts a
block in a layer, from its type, from its namespace
(`ApplyOnNamespace = true`) or from its project (`[assembly: Layer("…")]`).
`[IsNotSourceOfTruth]` on a type, a property or a field marks state as a
copy. `[ExcludeFromScan]` (`NoesisVision.Annotations`) leaves out the type,
member, parameter, namespace or project it is on. `[assembly: Library]` and
`[assembly: DeployableUnit]`
(`NoesisVision.Annotations.Infrastructure`) make a project a library or a
deployable unit. Actors, manual processes, rules and scenarios come from
[specs](#specs), not from attributes.
