# Examples

Three sample repositories. `discounts-java` and `ecommerce-dotnet` have
their code annotated for the Noesis parsers; `qdoc-java` has no code yet,
only the requirements its design starts from. `discounts-java` and
`qdoc-java` carry a knowledge graph under `.noesis/`; `ecommerce-dotnet` has
its parser config there and two scanned system models, and no change yet.
They are plain copies, not git submodules; nothing in them builds as part of
this monorepo.

`ecommerce-dotnet-ui-spike/` is no example of its own: a spike of a UI
driver for the BDD toolkit, run on `ecommerce-dotnet` and kept beside it so
that a scan of the example does not see it.

| Directory           | What it is                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Knowledge graph                                                                                                                                                                                                              |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `discounts-java/`   | Gradle, Java 25. Domain types carry `vision.noesis.annotations` stereotypes (`@ValueObject`, `@DomainService`, `@Repository`, `@OutAdapter`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `discounts-as-built`, the code as it stands in a sealed design document, then `weather-based-discount`, the next increment: its design document, the spec and the handover notes of the loop test. One scanned system model. |
| `ecommerce-dotnet/` | .NET 11, one solution of three projects. The `Sales` module of an e-commerce system is one project, `Sales`, whose namespaces name business concepts (orders, pricing, discounts, offers, products, clients, wholesale and online ordering, with C# 15 unions), annotated with `NoesisVision.Annotations` 0.2.3 attributes. Each type names its layer with `[Layer]` (`Domain`, `Application` or `Adapters`): the application services are `[ApplicationService]` blocks, and the `[OutAdapter]` classes implement the ports and are not implemented yet (every member throws). `Sales.Specs` holds its specs, written with `NoesisVision.BddToolkit`. `Startup` is the web host that registers the adapters, marked `[assembly: DeployableUnit("Main Monolith")]`; its technical building pieces (`DomainError`, `ValueObject<T>`, the message kinds, the use cases) come from `NoesisVision.TechToolkit`. | Two scanned system models: one from before the scanner read layers, deployable units and collaborators, and a current one.                                                                                                   |
| `qdoc-java/`        | No code yet: the business requirements for drafting quality documents (QDocs), from a domain discovery session.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | No changes yet, only a system model: the requirements are plain Markdown files beside it, to be added to a change through the plugin.                                                                                        |

## Trying the app on an example

From the repository root, after `bun install`, build the page once, then
point the service at an example:

```sh
bun run --cwd server/frontend build:spa
NOESIS_ROOT=$PWD/examples/discounts-java bun server/backend/src/main.ts
```

A terminal on stdin starts the page at once and opens the browser on it
(`NOESIS_OPEN_BROWSER=0` keeps it closed; the URL is in the "listening on"
log line). Swap in `ecommerce-dotnet` or `qdoc-java` for another example. Ctrl-C ends it.

To work on the app with reloading, run the dev servers against an example
instead. The backend (port 3001, watch mode, browser kept closed) and Vite both
inherit `NOESIS_ROOT`; open the URL Vite prints:

```sh
bun run dev:discounts-java      # or dev:ecommerce-dotnet, dev:qdoc-java
```

Each is `bun run dev` with `NOESIS_ROOT` set to that example.

Scanning `ecommerce-dotnet` (the Scan button, or `scan_system_model`) runs the
`noesis-parse-csharp` tool from the PATH. Install it once from this checkout
(see [`code-parsers/dotnet/README.md`](../code-parsers/dotnet/README.md)):

```sh
cd code-parsers/dotnet
dotnet pack src/Noesis.Parser.Cli -c Release
dotnet tool install -g Noesis.Parser --add-source src/Noesis.Parser.Cli/bin/Release
```

Without it a scan fails with `Cannot run noesis-parse-csharp`. The first scan
restores the example's packages and loads MSBuild, so it takes a while; later
ones take a few seconds. Scanning `discounts-java` runs `./gradlew noesisParse`
in the example, which needs the `vision.noesis.parser` Gradle plugin in the
local Maven repository (see below) and a JDK.

Both commands need a terminal on stdin. Without one (a background job, a CI
step, an agent's shell) the service takes stdin for MCP and quits when it
closes; give it a pseudo-terminal that stays open:

```sh
tail -f /dev/null | NOESIS_ROOT=$PWD/examples/discounts-java script -q /dev/null bun run dev
```

That is the macOS `script`; on Linux it is
`script -qc 'bun run dev' /dev/null`.

To drive the same example through the plugin, build it once, then start
Claude Code inside the example with the plugin from this checkout:

```sh
bun run build:plugin
cd examples/ecommerce-dotnet
claude --plugin-dir ../../plugins/claude-code
```

Each example's `.claude/settings.json` sets `NOESIS_SERVICE_ENTRY`, so the
plugin runs the service from this checkout's source, not its bundle.
Each example names its parser in `.noesis/settings.json`, which a
scan reads every time: `ecommerce-dotnet` says `{ "language": "csharp" }`;
`discounts-java` and `qdoc-java` say `{ "language": "java" }`, with the
`command` that runs the Noesis plugin their build declares: `./gradlew
noesisParse` for one, `./mvnw … process-classes noesis:parse` for the other. `qdoc-java` has no domain code yet, so its scan finds an empty
model. Nothing but that file picks the parser; no environment variable does.

`bun run test:e2e` covers `discounts-java`: every change,
design document and document in them must be served.

## Building the examples themselves

Only `discounts-java` and `ecommerce-dotnet` have code to build, and neither build is
needed for the app, only for working on the sample code. Each is its sources,
its build files, its parser config (`.noesis/settings.json`) and the
`.claude/settings.json` that points the plugin at this checkout's service,
nothing else: no CI, build scripts, IDE settings or notes from the runs.

- `discounts-java` depends on `vision.noesis:noesis-annotations:0.1.0` and
  applies the `vision.noesis.parser` Gradle plugin `0.1.0`, both from Maven
  Central (the plugin through `mavenCentral()` in the settings file's
  `pluginManagement`); `./gradlew build` builds it. `./gradlew noesisParse` there scans the
  example into the code model under `.noesis/tmp/parser/code-model/java/`
  with the hybrid engine (its sources use Lombok); a scan from the service
  runs the same command through its `.noesis/settings.json`.
- `qdoc-java` is a Spring Boot Maven project that depends on
  `vision.noesis:noesis-annotations:0.1.0` and declares the
  `noesis-parser-maven-plugin` `0.1.0`, both from Maven Central;
  `./mvnw process-classes noesis:parse` in the example writes the code model under
  `.noesis/tmp/parser/code-model/java/`; a scan from the service runs the
  plugin the same way through its `.noesis/settings.json`.
- `ecommerce-dotnet` takes `NoesisVision.Annotations` 0.2.3,
  `NoesisVision.TechToolkit` 0.2.0 and `NoesisVision.BddToolkit` 0.2.0 from
  nuget.org, the only feed in its `nuget.config`; `dotnet build
  MyCommerce.slnx` builds it (net11.0, so it needs a .NET 11 SDK). It is the
  `Sales` class library, its specs in `Sales.Specs` and the `Startup` web
  project, whose adapters are stubs: the specs run (`dotnet run --project
  Sales/Sales.Specs`), the application itself is not meant to be run.
