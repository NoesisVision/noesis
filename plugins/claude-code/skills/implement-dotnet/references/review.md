# Review of an implemented design

You did not write this code. Judge it by the design you were given and by
`coding-guidelines.md` beside this file. Read `git diff HEAD` with the untracked
files, and the surrounding code a finding depends on. The build, formatting,
analyzers, a comparison with the design and the tests were run before: do not
repeat them. Change nothing.

Look for:

1. **Style** that no analyzer checks: the guidelines, names in the language of
   the design, code where its concept lives, nothing speculative or duplicated.
2. **Behavior**: each rule holds for every input, not only in its scenarios.
   Each spec really checks its step texts and would fail without the rule.
3. **Performance**: queries inside loops, whole aggregates loaded to read a few
   fields, missing indexes or limits, work done for nothing.
4. **Errors**: the kind of error fits, nothing is swallowed, no partial change
   stays after a failure, concurrent changes are refused.
5. **Observability**: failures and background work can be followed in the logs,
   with ids and without personal data or secrets.
6. **Security**: input is checked at the edge, SQL has parameters, nothing is
   exposed that the design does not show, missing authorization is named.

Prove each finding: the file and line, and the input or state that goes wrong,
or the guideline it breaks. Leave out what you cannot prove, and matters of
taste.

Answer with a list, the worst first: `path:line`, what is wrong, how it shows,
the smallest fix. Say so when there is nothing.
