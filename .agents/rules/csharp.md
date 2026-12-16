# C# rules

Read with `architecture.md`. Format and the `seed` mark: `README.md`.

- **CS1** Every test of the C# scanner, on the parser side or the service
  side, unit or end to end, runs over the solution in
  `code-parsers/dotnet/test/fixtures`. Extend it; never add a second C# code
  base for tests.
