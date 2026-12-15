# Architecture rules

For all code, in every language. Format and the `seed` mark: `README.md`.

- **A1** `seed` One fact has one home. Before you add a type, a fixture, a
  list or a rule, find the one that exists and extend it.
- **A2** `seed` Remove a member that only forwards to another. Callers use the
  target.
- **A3** `seed` Code that decides names no transport, storage, build tool or
  runtime. Each of those is known in one place at the edge.
- **A4** `seed` One use case has one entry. Every caller goes through it,
  tests included.
- **A5** `seed` Check a value once, where it enters. Past that point its type
  is the guarantee, and nothing checks it again.
- **A6** `seed` A failure the code can foresee is a result the caller reads,
  not an exception it must know to catch.
- **A7** `seed` One concept has one word, the domain's, in every language and
  every layer (`parser`, `scanner`, `system model builder`).
- **A8** `seed` Build nothing for a case that does not exist yet: no option,
  parameter, interface or layer without a second user today.
- **A9** `seed` A change carries what it makes stale: tests, documents,
  skills, golden files, and the same construct in the other parser.
- **A10** `seed` A test enters where a user of the code enters, and fails when
  the behavior is taken out.
