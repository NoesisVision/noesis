# C# rules

Read with `architecture.md`. Format and the `seed` mark: `README.md`.

- **CS1** Every test of the C# scanner, on the parser side or the service
  side, unit or end to end, runs over the solution in
  `code-parsers/dotnet/test/fixtures`. Extend it; never add a second C# code
  base for tests.
- **CS2** An aggregate keeps its state private. Map it to rows in a type nested
  in it that has the adapters layer, such as `Order.Rows`; never add a getter
  for persistence.
- **CS3** An aggregate can be restored from its state changes, so that a
  scenario can describe its state with them.
