# Interview

Find out what the model needs, with as few questions as possible. Facts are
looked up; only decisions are asked for.

## Look up first

1. **Input.** The user's message, the files they point at and, when the work
   is in a change, its documents (`list_documents_in_change`,
   `get_document_in_change`).
2. **System model.** Call `get_newest_system_model` with a `workingFile`. When
   there is none, or the code moved on since its `scannedAt` (a later commit
   in `git log -1 --format=%cI`, or changes outside `.noesis/` in
   `git status --porcelain`), call `scan_system_model` first. Without code to
   scan the model is empty, and everything is new. Outline it with
   `search_elements`: modules, application services, all actors and manual
   processes, then the rules `within` the modules the input touches. Follow
   single elements with `get_relations`. Search the working file for the rest
   (problems, decisions, scenario steps, state, inputs); never read it whole.
3. **Pending work.** `get_design_buffer` with a `workingFile`, and the design
   documents not marked implemented: `list_changes`, then
   `list_design_docs_in_change`. Outline one with `search_elements`, passing
   its `change` and `designDoc` and `changed: "any"`. Open it whole only when
   it touches the same elements.

Tell the user in a few lines how you understand the request and which
existing or pending elements it touches. Then ask.

## Go from the general to the particular

Settle one level before the next. An answer on a higher level often removes
questions below it. Input often starts in the middle, with a solution or a
rule: settle the levels above it first.

1. **Why.** Who has which problem, what happens today, what is out of scope.
2. **Who does what.** The actors and their way from the start to the goal;
   what starts it when no person does.
3. **What the system does** at each step, and what each domain term means.
   Match both to elements the model has.
4. **Rules** of each behavior. The kinds in `modelling.md` say what to ask.
5. **Examples.** Concrete values for each rule: the limit itself, just over
   it, nothing, twice, too late, in the wrong state, by the wrong person.

## Ask

- Ask only when two plausible answers lead to different elements, rules or
  relations. Leave out screens, wording, technology and delivery plans.
- One round is one `AskUserQuestion` call of up to four questions that do not
  depend on each other. Start with an open question in plain text when the
  input is too thin for good options.
- Put the answer you would recommend first and say what each answer leads
  to. Ask with a concrete case: "Paid 100, returned one of two items: is 50
  given back?"
- Use the user's words, never modelling terms such as aggregate or rule kind.
- Common practice in the domain helps you ask. It is not an answer.
- Ask for a number or an example when a word is vague ("quickly", "large").
  When one word means two things, or two words one, settle which.
- When an answer contradicts the model, a pending design or an earlier
  answer, quote both and ask which holds.
- "I don't know" is an answer: note an open question and go on.

## Cross-check

With the draft written, before you save it:

- Every rule, limit and outcome of an example goes back to an answer, a source
  or the model. Anything else is your reading: ask about it.
- Every behavior and rule serves a problem, and every problem is served or
  named as open.
- Every step of a process has a behavior or is done by hand.
- Every state can be reached, and left unless it is final.
- What the change touches still keeps the rules the model has. Look at each
  behavior that reads or writes the same state, not only the new ones.
- No two rules, new, existing or pending, contradict each other.
- What must happen together, and what happens when the second part fails, is
  said.
- Each concept has one name everywhere, the model's when it has one.
