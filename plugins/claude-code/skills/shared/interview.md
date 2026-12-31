# Interview

Find out what the model needs. Facts are looked up, decisions are asked for,
and what is neither is named as an assumption, never passed off as a fact.

## Look up first

The three below are your only sources. Do not open or search the code, other
files of the repository, its history or the web, not even to check a detail;
step 2 only compares dates. When the sources do not say something, ask the
user for the fact. When only the code can tell, name what you want to read and
why, and read it only after the user agrees. A yes covers what you named: ask
again for anything more, and say what you read. Without the Noesis tools, say
so and stop.

1. **Input.** The user's message, the files they point at and, when the work
   is in a change, its documents (`list_documents_in_change`,
   `get_document_in_change`).
2. **System model.** Call `get_newest_system_model` with a `workingFile`. When
   there is none, or the code moved on since its `scannedAt` (a later commit
   in `git log -1 --format=%cI`, or changes outside `.noesis/` in
   `git status --porcelain`), call `scan_system_model` first. Without code to
   scan the model is empty, and everything is new. Outline it with
   `search_elements`: modules, application services, all actors and manual
   processes, then the rules `within` the modules the input touches. Read what
   an element says (definition, steps, state, inputs, calls) with the script
   below, never the file whole. That a block is in the model does not say it
   works today.
3. **Pending work.** `get_design_buffer` with a `workingFile`, and the design
   documents not marked implemented: `list_changes`, then
   `list_design_docs_in_change`. Outline one with `search_elements`, passing
   its `change` and `designDoc` and `changed: "any"`. Read what it does to the
   same elements with the script.

`bun "<absolute path of this folder>/scripts/elements.ts" "<working file>" --find "Order.Place, VIP"`
prints each element of a model, design document or buffer file that holds one
of the texts, the closest match first, with its fields and relations. When they
are too many, it counts them by kind and place and gives the rest as ids: run it
again with `--kind "rule, aggregate"`, `--within "Sales.Orders"` or both, with or
without `--find`. `--within` takes the path of a module, block or rule. Ids start
with their kind: `module|Sales.Orders`.

Tell the user in a few lines how you understand the request and which
existing or pending elements it touches. Then ask.

## Go from the general to the particular

Settle one level before the next. An answer on a higher level often removes
questions below it. Input often starts in the middle, with a solution or a
rule: settle the levels above it first.

1. **Why.** Who has which problem, what it costs them and what they do about it
   today; what else was considered, and why not; what is out of scope. Ask in
   the first round for what the input does not say, also when the request
   sounds clear: it is one solution, and the reasons shape the rest.
2. **Who does what.** The actors and their way from the start to the goal, and
   what each must see or be told on the way; what starts it when no person
   does.
3. **What the system does** at each step, and what each domain term means.
   Match both to elements the model has.
4. **Rules** of each behavior. Go through the `Ask` column in `modelling.md`
   for each rule, and through the rules the model has for the same state:
   which ones now apply to other values, get in the way or stop helping?
   Your options show only what you thought of, so close with an open question:
   what else must never happen here, must always happen, or goes wrong today?
5. **Examples.** Concrete values for each rule: the limit itself, just over
   it, an amount that does not divide evenly, nothing, twice, too late, in the
   wrong state, by the wrong person, with something missing or out of stock.

## Ask

- Ask only when two plausible answers lead to different elements, rules or
  relations. Leave out screens, wording, technology and delivery plans.
- One round is one `AskUserQuestion` call of up to four questions that do not
  depend on each other, each about one thing. Ask an open question in plain
  text.
- Put the answer you would recommend first and say what each answer leads
  to. Ask with a concrete case: "Paid 100, returned one of two items: is 50
  given back?"
- Use the user's words, never modelling terms such as aggregate or rule kind.
- Common practice in the domain helps you ask. It is not an answer.
- Ask for a number or an example when a word is vague ("quickly", "large").
  When one word means two things, or two words one, settle which.
- When an answer contradicts the model, a pending design or an earlier
  answer, quote both and ask which holds.
- "I don't know" about how the business works is an open question: note it and
  go on. About how to reach something they need, it leaves the choice to you:
  take the simplest way, say so, and do not leave the need open.
- An answer can settle half a question. Ask for the other half, or note it as
  open: a value you use until somebody knows is not an answer.

## Cross-check

With the draft written, before you save it, go through it element by element.
Most of what nobody said gets in while you write:

- Every rule, limit, refusal, default and outcome of an example goes back to an
  answer, a source or the model. Anything else is your reading, also when it is
  sensible. **List your readings**; the skill says what to do with them.
  `check-design.ts` in `format.md` lists the rules to go through.
- Every "I don't know", whole or half, is an open question that names the value
  used until it is answered.
- Every level above has its answers: the cost of the problem, what else was
  considered, the scope, what each person must see, the `Ask` column of each
  rule. What was never asked is a question now, not an open question: that is
  for what the user could not answer.
- Every behavior and rule serves a problem, and every problem is served or
  named as open.
- Every step of a process has a behavior or is done by hand.
- Every state can be reached, and left unless it is final; what gets on a list
  gets off it.
- What the change touches still keeps the rules the model has. Take them one by
  one, for each behavior that reads or writes the same state.
- No two rules, new, existing or pending, contradict each other, and none
  makes another useless or costly for the new case.
- What must happen together, and what happens when a part fails, comes twice or
  never comes, is a rule or an open question, not a remark.
- Texts, diagrams and relations say the same thing. What you say the system does
  today stands in a relation or a text of the model: a name alone shows nothing.
- Each concept has one name everywhere, the model's when it has one.
