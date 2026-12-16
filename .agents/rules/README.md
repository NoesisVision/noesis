# Rules

What code in this repository must look like, as its owner decided in reviews.
Agents that write code read these before writing. The `review` skill reviews
against them and is the only thing that edits them, after each review.

| File              | Read when you touch                                       |
| ----------------- | --------------------------------------------------------- |
| `architecture.md` | any code                                                  |
| `typescript.md`   | `server/`, `plugins/`, any `*.ts` or `*.tsx`              |
| `csharp.md`       | `code-parsers/dotnet`, `toolkits/dotnet`, any `*.cs`      |
| `java.md`         | `code-parsers/java`, any `*.java` or Java build file      |

Read `architecture.md` and the file of your language. Do not read the others.
`AGENT.md` stays the description of the repository and its conventions; these
files hold only what reviews decided.

## How a rule is written

- One imperative sentence. Add a second only for a reason that is not obvious
  or for the scope (`In examples/ecommerce-dotnet: …`).
- An id that never changes and is never reused: `A` architecture, `TS`, `CS`,
  `J`, then the next free number.
- At most one name from this repository as the example. No code blocks.
- `seed` after the id marks a rule an agent proposed and the owner has not yet
  confirmed. A confirmed rule carries no mark.
- A rule that turns out wrong is deleted, not commented out. A rule a linter
  now enforces is deleted too.
- More than 30 rules in one file: merge or split, and ask the owner how.
