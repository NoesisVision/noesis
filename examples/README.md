# Examples

Three sample repositories, each with its code annotated for the Noesis
parsers. `discounts-java` and `qdoc-java` carry a knowledge graph under
`.noesis/`; `ecommerce-dotnet` has its parser config there and two scanned
system models, and no change yet.
They are plain copies, not git submodules; nothing in them builds as part of
this monorepo.

`ecommerce-dotnet-ui-spike/` is no example of its own: a spike of a UI
driver for the BDD toolkit, run on `ecommerce-dotnet` and kept beside it so
that a scan of the example does not see it. Its test drives a real Chromium: set
`PLAYWRIGHT_CHROMIUM` to the browser's path.

| Directory           | What it is                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Knowledge graph                                                                                                                                                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `discounts-java/`   | Gradle, Java 25. Domain types carry `vision.noesis.annotations` stereotypes (`@ValueObject`, `@Identifier`, `@DomainService`, `@ApplicationService`, `@Factory`, `@Repository`, `@OutAdapter`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `discounts-as-built`, the code as it stands in a sealed design document, then `weather-based-discount`, the next increment: its design document, the spec and the handover notes of the loop test. Three scanned system models. |
| `ecommerce-dotnet/` | .NET 11, one solution of three projects. The `Sales` module of an e-commerce system is one project, `Sales`, whose namespaces name business concepts (orders, pricing, discounts, offers, products, clients, wholesale and online ordering, with C# 15 unions), annotated with `NoesisVision.Annotations` 0.2.3 attributes. Each type names its layer with `[Layer]` (`Domain`, `Application` or `Adapters`): the application services are `[ApplicationService]` blocks, and the `[OutAdapter]` classes implement the ports; only `SqlOrderRepository` and the two `SqlOrderDetailsFinder`s are implemented, the others throw. The repository stores `Order` and `OrderHeader` as rows, with `NoesisVision.TechToolkit.Persistence`. Each root keeps its state private; its rows are a type nested in it, in the layer `Adapters`, that maps the state both ways. All SQL is written with its SQL DSL, on tables that its generator makes from the row types marked `[Table]`. `Sales.Specs` holds its specs, written with `NoesisVision.BddToolkit`: at API level the orders are in PostgreSQL, at the level of application services in memory. `SalesModule` registers its adapters and the validators of its inputs, and its `[InAdapter]` endpoints expose the use cases over HTTP with `NoesisVision.TechToolkit.Api`, each endpoint with versions of its own. `Startup` is the web host, marked `[assembly: DeployableUnit("Main Monolith")]`; its technical building pieces (`DomainError`, `ValueObject<T>`, `StateChange`, the message kinds, the use cases) come from `NoesisVision.TechToolkit`. | Two scanned system models: one from before the scanner read layers, deployable units and collaborators, and a current one.                                                                                                      |
| `qdoc-java/`        | Maven, Spring Boot 4.1, Java 25. The QDoc System, for preparing quality documents (QDocs): two bounded contexts, `preparation` and `notifications`, each a package under `com.example.qdocmanagement`, whose types carry `vision.noesis.annotations` stereotypes (`@AggregateRoot`, `@DomainEntity`, `@ValueObject`, `@Identifier`, `@ApplicationService`, `@DomainService`, `@Command`, `@Event`, `@Repository`, `@Gateway`, `@Provider`, `@Publisher`). Only the first use case, creating a QDoc, is implemented, with its tests. The business requirements, from a domain discovery session, are Markdown files under `src/test/resources/`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `create-a-qdoc`, the first use case: its design document and the use case document `UC-1`. Six scanned system models: four empty ones from before there was code, then two of the code.                                         |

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

To run a second copy, from another worktree for instance, set `PORT`. The page
takes that port and the backend the next one:

```sh
PORT=3010 bun run dev:discounts-java   # page on 3010, backend on 3011
```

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
ones take a few seconds.

Scanning a Java example runs its build: `./gradlew noesisParse` in
`discounts-java`, `./mvnw … process-classes noesis:parse` in `qdoc-java`.
Both need a JDK; their builds take the released parser and annotations
0.2.0 from Maven Central.

Both ways of starting the service need a terminal on stdin. Without one (a
background job, a CI step, an agent's shell) the service takes stdin for MCP
and quits when it closes; give it a pseudo-terminal that stays open:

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
noesisParse` for one, `./mvnw … process-classes noesis:parse` for the other.
Nothing but that file picks the parser; no environment variable does.

`bun run test:e2e` covers `discounts-java`: every change,
design document and document in them must be served.

## Building the examples themselves

All three have code to build, and no build is needed for the app, only for
working on the sample code. Each is its sources,
its build files, its parser config (`.noesis/settings.json`) and the
`.claude/settings.json` that points the plugin at this checkout's service,
nothing else: no CI, build scripts, IDE settings or notes from the runs.

- `discounts-java` depends on
  `vision.noesis:noesis-annotations:0.2.0` and applies the
  `vision.noesis.parser` Gradle plugin `0.2.0`, both from Maven Central;
  `./gradlew build` builds it. `./gradlew noesisParse`
  there scans the example into the code model under
  `.noesis/tmp/parser/code-model/java/` with the hybrid engine (its sources
  use Lombok); a scan from the service runs the same command through its
  `.noesis/settings.json`.
- `qdoc-java` is a Spring Boot Maven project that depends on
  `vision.noesis:noesis-annotations:0.2.0` and declares the
  `noesis-parser-maven-plugin` `0.2.0`, both from Maven Central;
  `./mvnw verify` builds it and runs its
  tests (Java 25). `./mvnw process-classes noesis:parse` in the example
  writes the code model under `.noesis/tmp/parser/code-model/java/` with the
  source engine; a scan from the service runs the plugin the same way through
  its `.noesis/settings.json`.
- `ecommerce-dotnet` takes `NoesisVision.Annotations` 0.2.3,
  `NoesisVision.TechToolkit` and `NoesisVision.BddToolkit` 0.4.0 and
  `NoesisVision.TechToolkit.Persistence` 0.4.1 from nuget.org, the only feed in
  its `nuget.config`; `dotnet build MyCommerce.slnx` builds it (net11.0, so it
  needs a .NET 11 SDK). It is the `Sales` class library, its specs in
  `Sales.Specs` and the `Startup` web project, whose adapters are stubs except
  `SqlOrderRepository` and the two `SqlOrderDetailsFinder`s: the specs run
  (`dotnet run --project Sales/Sales.Specs`), and those at API level need
  Docker, for PostgreSQL. The application itself is not meant to be run.
