---
name: create-design-doc
description: Design what a Noesis change does to the code's domain model — the modules, building blocks and behaviors it adds, modifies or removes, the rules those behaviors follow and the scenarios that illustrate them — from the change's documents and the scanned system model, and store it in the change as a design document, or as several alternative ones, each designed by its own subagent, for the user to compare. Use when the user asks to design a change, model it, plan its implementation or write its design doc from the specs, notes or transcripts it collects.
argument-hint: [change-id] [number of designs] [instructions]
---

# Create a design document

A design document says what a change does to the implemented model: the
modules, building blocks and behaviors it adds, modifies or removes, the
rules those behaviors follow, the scenarios that illustrate the rules, and
the relations between them all. It is a diff against the newest
system model — what the scanner found in the code — and never against an
earlier design document. You read the change's documents and the system
model, design the change as an experienced architect and analyst would,
write the design document to a JSON working file and hand that file's path
to `create_design_doc_in_change`. The service checks it against its contract
and the scan, mints its id and stores it in the change. When the user asks
for several alternatives, you prepare the ground once and hand each option
to a subagent of its own.

## Contracts

- Working file: `${CLAUDE_PLUGIN_ROOT}/contracts/design-document.schema.json`,
  with a worked example beside it, `design-document.example.json`.
- Baseline: `${CLAUDE_PLUGIN_ROOT}/contracts/system-model.schema.json`, the
  shape `get_newest_system_model` answers with.

Both are JSON Schema. Read them at step 6, not from memory.

## Modelling guidance

`${CLAUDE_PLUGIN_ROOT}/skills/create-design-doc/references/modelling.md`:
definitions, problems, decisions, modules, building block types, use cases, actors and
manual processes, rules, scenarios. Read it at step 5.

## Steps

1. **Ask how many designs.** Unless the user already said, ask how many
   alternative design documents to generate: one design, or two, three or
   four options to compare, each designed by a subagent of its own. When
   step 2 must ask which change too, call `list_changes` first and ask both
   in one `AskUserQuestion` round.
2. **Pick the change.** Call `list_changes`. When the user named a change
   (an id, a name or a tracker key) and exactly one listed change matches,
   use its id. Otherwise ask the user which change to design, offering the
   listed changes by name, key and id, newest first. For a change Noesis
   does not track yet, use the `add-change` skill first.
3. **Read the sources.** Call `list_documents_in_change`, then
   `get_document_in_change` for every document it lists. The user's message
   is a source too, and so is any file the user points at; read those with
   your own file tool. When there is nothing to design from, ask for source
   material, offering the `add-document-to-change` skill. When sources
   disagree, trust them in this order: the user's message, files the user
   pointed at, the change's documents (newer before older), the system
   model. Note the problems as you read: who has which one, in the
   stakeholder's words, one per distinct problem. Note the decisions the
   sources record too: what was chosen, between which options and why.
4. **Load the baseline.** Call `get_newest_system_model`. Scan first with
   `scan_system_model`, then call `get_newest_system_model` again, when
   there is no scan yet or the code has moved on since `scanned_at`: the
   last commit (`git log -1 --format=%cI`) is newer, or
   `git status --porcelain` lists changes outside `.noesis/`. An empty
   model is a green field: everything the design names is new. The model is
   the only baseline; its ids are the only ones `modified` and `removed` may
   name.
5. **Design.** Read the modelling guidance now, then work through:
   - **Problems.** The business problems the change should solve, each
     with the stakeholder the sources name, or none, and a definition in
     their words. A problem is a pain or a job to be done, never a
     solution. The system model keeps the problems and decisions of earlier
     designs: refer to one it has rather than add it again.
   - **Decisions.** The choices a source records or the user makes while
     you design: the circumstances, the options, and the choice with its
     rationale. Each solves problems (`decision_solves_problem`) and shapes
     elements of the design (`decision_shapes_element`).
   - **Modules.** Place the work in existing modules first. A new module
     only for a cohesive group of building blocks, under the module closest
     to it in meaning. A new root module needs the user's approval, always.
   - **Actors and manual processes.** Every goal a person reaches by
     driving the system is a manual process (`manualProcesses`): the work
     they do by hand, whose `manual_process_invokes_behavior` relations name
     the system's behaviors it invokes, in no order. Each actor (`actors`)
     invokes behaviors of their own (`actor_invokes_behavior`); reuse the
     actor names the system model already uses, verbatim. The behaviors a
     process or an actor invokes are those of application services. A
     behavior says nothing about who calls it.
   - **Building blocks and behaviors**, with each block's type (a
     message is a block of type `command`, `query` or `event`; a behavior
     has no type), the state of each block, the inputs and output of each behavior, and the calls
     between them. Take ready solutions from the sources, diagrams
     especially.
   - **Rules**, one per requirement statement, each with its kind and, when a source gives
     one, its rationale, and the behaviors that follow it
     (`behavior_governs_rule`). A rule the actor keeps by hand, which no
     behavior enforces for them, is governed by the manual process instead
     (`process_governs_rule`). A quality or a constraint nothing follows is
     no rule.
   - **Scenarios**, at least one per rule, each illustrating one rule
     (`scenario_illustrates_rule`), as the Gherkin steps of given, when and
     then they become, the `when` calling the behavior that governs the
     rule. A scenario lives in a feature file in the code, where the scan
     reads it. A manual process gets scenarios too
     (`scenario_illustrates_manual_process`): how its actors go through it,
     step by step.

   Then look for contradictions between sources, missing information and
   places where several designs fit. Resolve one yourself only when a
   source states the answer explicitly. Ask the user about every other one,
   in one `AskUserQuestion` round, each question with two or three
   candidate answers. Continue only once the user has decided.

   With several designs, work through the list only as far as it takes to
   find the open questions and the places where designs diverge, and ask
   only about contradictions and missing information: the places where
   several designs fit are what the options explore. Then go on with
   [Several designs](#several-designs) instead of step 6.

6. **Diff against the baseline.** Read both contracts now. A design has
   two halves: the elements (`problems`, `decisions`, `modules`,
   `buildingBlocks`, `behaviors`, `rules`, `scenarios`, `actors`,
   `manualProcesses`), each carrying only what is its own, and
   `relations`, one list beside them of every tie between two elements. For
   every element and every relation, ask whether the system model has it:
   - **Not in the model:** `added`, with every field given a value except
     `diagram`, which only an element worth drawing has, and a rule's
     `rationale`, which only a source gives.
   - **In the model and changed:** `modified`, with its id (a relation's
     key) and only the fields that change. The `description`
     of a scenario is always a change note: `"Change note: "`, then what
     changes and why, so a reader sees why the scenario is in the diff. An
     element's `definition` never is: give it only when what the element is
     changes, and then write the whole new definition. Nor is a rule's
     `description`: it is the requirement's whole new statement. Say why a
     modified element, rule or relation is in the diff in the design
     document's `description`.
   - **In the model and retired:** `removed`, by id (a relation by its
     key). Remove a building block's behaviors with it, and a rule's
     scenarios and relations with the rule.
   - **In the model and unchanged:** leave it out, even when the design
     refers to it. A reference resolves against the model.

   Every element is in a list of its own, rules in `rules` and scenarios in
   `scenarios` too, never inside a module, a block or a behavior; inside an
   `added` element everything is added. An element whose own fields stay but
   whose relations change
   is listed in `modified` by its id alone. Each relation is
   `{ "kind": …, "from": …, "to": … }` and the data of its edge:
   - `module_contains_module`, `module_contains_block`: a module holds a
     module or a block, whose id is the module's id and its own name.
   - `exposes`: a building block's behavior. `extends`: a building block
     extends or implements another.
   - `has_state`: a piece of a block's state, with its `name`.
   - `has_input`: a parameter of a behavior, with its `name` and its
     `position` in the signature, counting from 1.
   - `has_output`: what a behavior gives back, always named `"result"`; a
     behavior has at most one.
   - `behavior_invokes_behavior`: a behavior calls another, with its
     `order` among the behavior's calls, counting from 1.
   - `behavior_governs_rule`: a behavior follows a rule.
     `process_governs_rule`: a manual process keeps a rule by hand.
     `scenario_illustrates_rule`: a scenario is an example of a rule, its
     id the rule's path and its own name.
     `scenario_illustrates_manual_process`: a scenario is an example of a
     manual process, its id the process's name and its own name.
   - `manual_process_invokes_behavior`: a step of a scenario of a manual
     process runs a behavior. `actor_invokes_behavior`: an actor runs a
     behavior in such a step. One relation for each pair, however many
     steps run it; neither has an order.
   - `decision_solves_problem`: a decision solves a problem.
     `decision_shapes_element`: a decision shapes a system, a module, a
     building block, a behavior, a deployable unit, a deployment container,
     a library, a layer or a manual process.

   The three `has_*` relations are slots: `to` is the building block or
   primitive the slot is typed by, never a collection, and `cardinality` how
   many values it holds: `"1"`, `"0..1"` when it may be absent (an optional
   parameter, a nullable value) or `"*"` for any collection, empty or not.
   A collection of collections is `"*"` of its innermost element. A slot's
   `to`, `cardinality` and `position`, and a call's `order`, are fields,
   written `{ "value": … }`; its `kind`, `from` and `name` are not, nor is
   any part of another relation. A slot is known by its holder and name,
   so `modified` changes its type, cardinality or position in place; a call
   by its two ends, so `modified` changes its order. Any other relation that
   changes is one removed and one added. `removed` names a relation by its
   key: `kind`, `from` and `to`, and a slot's `name` too, as the system
   model holds them.

   Every element the design adds under another has the relation that
   contains it added beside it: `module_contains_module` or
   `module_contains_block` from its module, `exposes` from its building
   block. Only a root module has none. When the design removes an element
   whose holder stays, it removes that relation too. Every added rule has an
   added `behavior_governs_rule` from a behavior that follows it, or a
   `process_governs_rule` from a manual process that does, and every added
   scenario a `scenario_illustrates_rule` to the rule its id is under, or a
   `scenario_illustrates_manual_process` to the process. Problems, decisions,
   actors and manual processes belong to no module and need no containment.
   Problems and decisions enter the system model when a design document is
   saved and stay there over every scan, so one the model has is `modified`
   or `removed` like any other element. Manual processes are only ever
   `added`: no scan finds one, so there is nothing to modify or remove. A
   rename of an element in the model is a removal of the old id and an
   addition of the new one, and every reference to the old id, in the
   relations too, moves to the new one.

7. **Find the scratch directory.** It is the absolute path named in the
   description of the `path` parameter of `create_design_doc_in_change`, of
   the form `.noesis/sessions/<session>/`. Take it from there, never from
   memory: it changes every session.
8. **Write the working file** into the scratch directory, e.g.
   `<scratch directory>/design-doc.json`: `name` (a human title, usually the
   change's), `description` (the overview, as the contract states it;
   read
   `${CLAUDE_PLUGIN_ROOT}/skills/create-design-doc/references/description.md`
   before writing it), `problems`, `decisions`, `modules`, `buildingBlocks`, `behaviors`,
   `rules`, `scenarios`, `actors`, `manualProcesses` and `relations`. No
   `id`, no `implemented`. Write every field as
   `{ "value": … }` and never with `author`: you are the agent. Leave out a
   change set with nothing in it.
   Before saving, check that both ends of every relation name an element
   this design adds or modifies, one the system model has, or, for a slot's
   `to`, a primitive; that every element added under another has its
   containment added; that every added rule has a `behavior_governs_rule`
   or a `process_governs_rule` and every added
   scenario a `scenario_illustrates_rule` or a
   `scenario_illustrates_manual_process` to what its id is under; that nothing refers to an id the design removes; that
   every input of a behavior has its own `position`; that every decision's
   `choice` names one of its own `options`, and that every `noesis:` link in
   `description` names an element this design adds, modifies or removes, or
   one the system model has.
9. **Save it.** Call `create_design_doc_in_change` with the change's id and
   the working file's `path`.
10. **Read its dependencies.** Call `get_design_doc_dependencies_in_change`
    with the change's id and the id the tool answered with. It compares the
    design done with the newest scan. Note each module dependency it marks
    `added` or `removed`.
11. **Report** the id the tool answered with, what the design adds, modifies
    and removes (counted per problems, decisions, modules, building blocks,
    behaviors, rules and scenarios), the module dependencies it adds and
    removes, the problems no decision solves, the requirements left to the
    documents because no behavior follows them, and every assumption you
    made that no source stated. Report the dependencies; do not change the
    design for them on your own.

## Several designs

Each option is designed and saved by a subagent of its own, from the same
sources, baseline and answers; you choose the directions and compare the
results.

1. **Choose the directions**, one per option: a paragraph naming the choice
   the option makes where designs diverge — which module the work lands in,
   where an aggregate's boundary runs, which behavior governs a rule, a
   new building block or an extended one, a direct call or an event — and
   what it trades. They differ in substance, not wording; put the one you
   would recommend first. When the sources leave fewer designs worth
   comparing than the user asked for, say so and ask whether to generate
   fewer.
2. **Tell the user** the directions, one line each.
3. **Brief each subagent.** Find the scratch directory as in step 7. Fill
   `${CLAUDE_PLUGIN_ROOT}/skills/create-design-doc/references/alternative-brief.md`
   once per option, every placeholder with an absolute path or a literal
   value, since a subagent reads no variable: the design document is named
   `<name> — option <n>: <its direction in a few words>`, its working file
   is `design-doc-option-<n>.json`.
4. **Launch them together:** one general-purpose subagent per option, all in
   one message so they run in parallel. Do not design an option yourself,
   and do not edit or save one a subagent wrote.
5. **Compare and report** once every subagent has answered: a table of the
   options with id, direction, what each adds, modifies and removes, and the
   module dependencies each adds and removes;
   then, per option, its trade-offs and assumptions; then the one you would
   pick and why. Name an option that failed, with its reason, and offer to
   run it again. Every saved option stays in the change.

## Ids and names

- Ids spell the path: `module|sales.refunds`,
  `building_block|sales.refunds.Refund`,
  `behavior|sales.refunds.Refund.issue`. A building block always sits in a
  module and a behavior in a building block; its `name` is the last
  segment of its id. An actor and a manual process belong to no module:
  `actor|Support agent`, `manual_process|Refund a returned order`. Nor do
  a problem and a decision: `problem|Slow refunds`,
  `decision|Refund by line`.
- A rule's id is the path of the module of the behavior that governs it,
  then its name: `rule|sales.refunds.Refund never exceeds paid amount`. A
  scenario's is its rule's path, then its name:
  `scenario|sales.refunds.Refund never exceeds paid amount.Refunding one line of a paid order`;
  a scenario of a manual process is under the process's name:
  `scenario|Refund a returned order.A returned line is refunded`.
- Names match the code the scanner reads, because the next scan is compared
  to them: follow the casing and conventions of the ids in the system model
  (`ApplyOn` in C#, `getCurrent` in Java); in a green field, those of the
  language the code is written in. One behavior per method name:
  overloads are one behavior.
- A name never holds `.` or `|`, rule and scenario names included.
- Names are English, or the code's identifiers. Every definition, every
  description and every scenario step is in the dominant language of
  the sources; do not translate them.

## When the tool refuses

- **The working file does not fit the contract.** Nothing was written. The
  issue list gives the path of each problem; correct the file and call
  again.
- **The design breaks its rules.** Nothing was written. Each line names a
  field and what to do:
  - _the scanned model has no such element or part_: the id or a
    relation's key is misspelt, or the element or relation is new and
    belongs in `added`. Check it against the system model.
  - _nothing is scanned yet_: there was no scan when the tool checked.
    Scan with `scan_system_model` and call again.
  - _the item is new, so this field needs a value_: give that field of the
    added item a `{ "value" }`.
  - _write every field as the agent_: remove `author` from the field.
  - _a decision chooses one of its own options_: write the `name` of one of
    its `options` as the `option` of its `choice`, or add the option.
  - _a rule enters the model only through a behavior or a manual process
    that follows it_: add a `behavior_governs_rule` relation from that
    behavior, or a `process_governs_rule` from that process, to the rule,
    or drop a rule nothing follows.
  - _the element its id places this one under has no relation to it_: add
    its `module_contains_module`, `module_contains_block` or `exposes` to
    `relations.added`.
  - _this end of the relation is no element of the design or the scanned
    model_: add the element, or point the relation at one that exists.
  - _what holds what is in the ids too_: a containment's `to` is `from`'s id
    and its own name, a `scenario_illustrates_*`'s `from` is the id of the
    rule or the manual process it illustrates and the scenario's own name;
    point the relation at the element its id names.

  Fix every line, then call again; repeat until the tool accepts the file.

- **There is no such change.** The id did not come from `list_changes`.
  Call it again and ask the user, as in step 2.

## Rules

- Design only what the sources support. A rule, scenario or piece of
  state no source states is an assumption: ask about it, or name it in the report.
  A decision is one only when a source or the user made it.
  Choosing building blocks and behaviors that realise the sources is the
  design's job.
- Never write under `.noesis/` yourself, except the working file in the
  scratch directory; the tool stores the design document.
- Never write or derive an id for the design document: the service mints
  it. Every call creates a new design document. Do not call
  `update_design_doc_in_change`: revising a design document is the
  `update-design-doc` skill's job, or the user's in the Noesis page.
- The diff baseline is the newest system model and nothing else: not an
  earlier design document, not your memory of the code.
