---
name: update-design-doc
description: Revise an existing Noesis design document as the user asks — add, change, move, rename or remove its problems, decisions, modules, building blocks, behaviors, relations, rules, scenarios or diagrams — starting from the version stored now, edits made in the Noesis page included, and store it in place under the same id. Use when the user asks to change, revise, correct, extend, rework or apply feedback to a design document (design doc) of a change.
argument-hint: [change-id] [design-doc-id] [what to change]
---

# Update a design document

A design document says what a change does to the implemented model, as a
diff against the newest system model. Updating one revises that diff in
place: you fetch the design document as it is stored now, edit it as the
user asks, and hand it back to `update_design_doc_in_change`, which checks it
against its contract and the scan and replaces it under the same id. You
change what the request reaches and what has to change with it, and leave
everything else exactly as it was.

## Contracts

- Working file: `${CLAUDE_PLUGIN_ROOT}/contracts/design-document.schema.json`,
  with a worked example beside it, `design-document.example.json`.
- Baseline: `${CLAUDE_PLUGIN_ROOT}/contracts/system-model.schema.json`, the
  shape `get_newest_system_model` answers with.

Both are JSON Schema. Read them at step 6, not from memory.

## Modelling guidance

`${CLAUDE_PLUGIN_ROOT}/skills/create-design-doc/references/modelling.md`:
definitions, problems, decisions, modules, building block types (messages among them),
use cases, actors and manual processes,
rules, scenarios. A revision follows it as a new design does. Read it at
step 6.

## Steps

1. **Pick the change.** Call `list_changes`. When the user named a change
   (an id, a name or a tracker key) and exactly one listed change matches,
   use its id. Otherwise ask the user which change, offering the listed
   changes by name, key and id, newest first.
2. **Pick the design document.** Call `list_design_docs_in_change`. When the
   user named one, or the change has exactly one, use its id. Otherwise ask
   which to revise, offering them by name and id. When the change has none,
   there is nothing to update: offer the `create-design-doc` skill.
3. **Ask before revising an implemented design.** When the listing marks the
   design document implemented, the code already follows it and the scanner
   replays it. Ask whether to revise it anyway or to design the follow-up
   as a new design document with `create-design-doc`.
4. **Fetch the newest version as a working file.** Find the scratch
   directory: the absolute path named in the description of the
   `workingFile` parameter of `get_design_doc_in_change`, of the form
   `.noesis/sessions/<session>/`. Take it from there, never from memory: it
   changes every session. Call `get_design_doc_in_change` with the change,
   the id and `workingFile: "design-doc.json"`. The service writes the
   design document there as it is stored now, without `id` and
   `implementedAt`, and answers with the path. Fetch it anew for every
   revision, even one you made earlier in this session: a person may have
   edited it in the Noesis page since. Read the working file whole.
   Then list the fields a person wrote or accepted in the Noesis page:

   ```
   bun "${CLAUDE_PLUGIN_ROOT}/skills/update-design-doc/scripts/human-fields.ts" \
     "<scratch directory>/design-doc.json"
   ```

   It prints each one's path and value and changes nothing. These are the
   accepted fields; step 6 asks before touching any of them.

5. **Load what the revision needs.**
   - **The request.** The user's message is the main source: what to
     change and why. Note every edit it asks for.
   - **The sources.** When the request refers to the change's documents,
     or adds a problem, a decision, a rule or a scenario, call `list_documents_in_change`
     and `get_document_in_change` for the documents that bear on it. A new
     problem or decision comes from a source or the user, never from you.
   - **The baseline.** Call `get_newest_system_model`. Scan first with
     `scan_system_model`, then call `get_newest_system_model` again, when
     there is no scan yet or the code has moved on since `scanned_at`: the
     last commit (`git log -1 --format=%cI`) is newer, or
     `git status --porcelain` lists changes outside `.noesis/`. Its ids are
     the only ones `modified` and `removed` may name.

   When sources disagree, trust them in this order: the user's message,
   files the user pointed at, the change's documents (newer before older),
   the design document as stored, the system model.

6. **Plan the revision.** Read the contracts and the modelling guidance
   now. List each edit the request asks for, then follow each one through
   the design document to everything that must change with it:
   - **References.** Both ends of a relation: each names an element this
     design adds or modifies, one the system model has, or a primitive (a
     slot's `to` only). A
     rename moves every reference to the old id or name, in `relations`
     too.
   - **Containment.** An element added under another has the relation that
     contains it added in `relations`: `module_contains_module` or
     `module_contains_block` from its module, `exposes` from its building
     block. A removed element whose holder stays has that relation removed;
     a moved element has the old one removed and the new one added.
   - **Slots.** A block's state (`has_state`), a behavior's inputs
     (`has_input`) and its output (`has_output`, always named `"result"`)
     are relations with a `to` (a building block or a primitive, never a
     collection) and a `cardinality`: `"1"`, `"0..1"` when it may be absent,
     `"*"` for any collection. An input's `position` counts from 1; adding,
     removing or moving one renumbers the inputs after it. A call's `order`
     (`behavior_invokes_behavior`) is its place among the behavior's calls,
     counting from 1.
   - **Ids and names.** Ids spell the path (`building_block|sales.refunds.Refund`),
     so moving or renaming a module or a building block renames every
     element beneath it, and a name is always the last segment of its id.
     A rule's id is the module of the behavior that governs it
     (`rule|sales.refunds.Refund never exceeds paid amount`) and a
     scenario's is under its rule, so moving that behavior to another
     module, or renaming the module or the rule, renames the rule and its
     scenarios. A scenario of a manual process is under the process's name
     (`scenario|Refund a returned order.A returned line is refunded`), so
     renaming the process renames its scenarios. Follow the casing of the
     ids in the system model.
   - **Diagrams.** Every diagram that draws a changed element: a module's
     flowchart, a behavior's sequence diagram, an aggregate's entity
     diagram.
   - **Rules and scenarios.** A rule or scenario that states what the
     revision changes is rewritten with it; one that no longer holds is
     dropped, a rule with its scenarios and relations. A new requirement is
     a new rule, of the kind that fits, governed by the behaviors that
     follow it, with at least one scenario. A removed or renamed behavior
     takes its `behavior_governs_rule` with it: a rule nothing governs any
     more moves to the behavior that now follows it, or is dropped. A scenario's
     `when` calls the behavior that governs its rule; when that behavior
     changes, so does the step.
   - **Problems and decisions.** A decision has its circumstances, its
     options and a `choice`: one of the options, with the rationale for it.
     A `decision_solves_problem` joins it to each problem it solves, a
     `decision_shapes_element` to each element it shapes; a renamed element
     takes those relations with it. When the revision reverses a choice, its
     rationale and the elements it shapes change too. Problems and
     decisions are in the system model from the moment a design document is
     saved, those of this document included, over every scan. One this
     design adds stays in `added`: edit it there.
   - **Actors and manual processes.** A behavior says nothing about who
     calls it. When the revision changes what a person does by hand, it
     changes the manual process (`manualProcesses`), its scenarios
     (`scenario_illustrates_manual_process`), the behaviors it invokes
     (`manual_process_invokes_behavior`, in no order) and the behaviors
     each actor invokes (`actor_invokes_behavior`); a removed or renamed
     behavior takes those relations, and the steps that run it, with it. A
     rule the actor keeps by hand is governed by the process
     (`process_governs_rule`).
   - **The description.** The design document's `description` says what
     the design covers and why, including why each element it modifies
     changes. Revise it to match.

   Leave everything the request does not reach exactly as stored, wording
   included.

   Then check the plan against the accepted fields of step 4. An edit
   touches an accepted field when it gives it another value, turns it into
   `{ "changed": false }`, deletes the item that holds it, or renames or
   moves the element that holds it (its path changes, so it is a new field).
   Ask the user before every such edit, even one the request names
   explicitly: name the field by its path, quote its current value and the
   value you propose, and offer to change it or to keep it. Change an
   accepted field only on a yes. On a no, keep it as stored and rework the
   plan around it; when the request cannot be met without it, say so.

   Also look for contradictions between the request and the design, missing
   information and places where several revisions fit. Resolve one yourself
   only when a source states the answer explicitly. Ask about every other
   one in the same `AskUserQuestion` round as the accepted fields, each
   question with two or three candidate answers (several rounds when there
   are more than four questions). Continue only once the user has decided.

7. **Edit the working file in place**, one targeted edit at a time with
   your file edit tool; never rewrite the whole file. The diff against the
   newest system model follows the same questions as a new design:
   - **Not in the model:** `added`, with every field given a value except
     `diagram`. Changing an element that is only in `added` is editing that
     item; dropping it is deleting the item from `added`, never listing it
     under `removed`.
   - **In the model and changed:** `modified`, with its id (a relation's
     key) and only the fields that change. The `description` of a scenario
     is a change note: `"Change note: "`, then what changes and why. An
     element's `definition` is never one, nor is a rule's `description`.
     A slot is known by its holder and `name`, so its `to`, `cardinality`
     and `position` change in place; a call by its two ends, so its
     `order` does. Any other relation that changes is one removed and one
     added. An element whose own fields stay but whose relations change is
     listed in `modified` by its id alone.
   - **In the model and retired:** `removed`, by id; a relation by its key:
     `kind`, `from` and `to`, and a slot's `name` too, as the system model
     holds them. Remove a building block's behaviors with it, and a rule's
     scenarios and relations with the rule.
   - **In the model and unchanged:** left out. A rename of an element in
     the model is a removal of the old id and an addition of the new one.

   Rules and scenarios are lists of their own, `rules` and `scenarios`,
   joined to behaviors, rules and manual processes by
   `behavior_governs_rule`, `scenario_illustrates_rule` and
   `scenario_illustrates_manual_process` in `relations`; every added rule
   has an added `behavior_governs_rule` or `process_governs_rule` to it.
   Actors and manual processes are lists of their own too, `actors` and
   `manualProcesses`, in no module.

   Write a field you change as `{ "value": … }`, without `author`: the
   service records it as the agent's. That holds for an accepted field the
   user let you change too, so a person accepts it again in the page. Every
   field you leave alone stays exactly as the working file holds it,
   `author` included: an accepted field you do not change stays the
   person's. Keep `implemented` as it was. Leave out a change set that ends
   up empty.

8. **Save it.** Call `update_design_doc_in_change` with the change's id, the
   design document's id and the working file's `path`. The id stays as it
   was, even when the name changes.
9. **Read its dependencies.** Call `get_design_doc_dependencies_in_change`
   with the change's id and the design document's id. It compares the
   design done with the newest scan. Note each module dependency it marks
   `added` or `removed`.
10. **Report** what the revision changed, counted per problems, decisions, modules,
    building blocks, behaviors, rules and scenarios added, modified and
    removed by this
    revision (not by the whole design); the module dependencies the design
    adds and removes, without changing the design for them on your own; the accepted fields the user let you
    change, which now wait to be accepted again, and the ones kept because
    the user said no; the problems no decision solves that the revision
    introduced; and every assumption you made that no
    source stated.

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
  - _a human wrote or accepted this field with another value, or not at
    all_: the field carries `"author": "human"` but is not the accepted
    field the stored version holds at that path. When the user let you
    change it, take `author` out. Otherwise restore it exactly as step 4's
    list shows it, and ask before changing it.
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
  An element the newest scan dropped since the design was written fails
  the same way: say so in the report, and ask the user before restructuring
  more of the design than the request reaches.

- **There is no such change or design document.** The id did not come from
  `list_changes` or `list_design_docs_in_change`. Call them again and ask
  the user, as in steps 1 and 2.

## Rules

- A field a person wrote or accepted is theirs: never change, empty or
  delete one, nor rename or move what holds it, without the user's yes, and
  never write a field in a person's name. One you leave alone stays theirs.
- Revise only what the request reaches and what must change with it. A
  rule, scenario or piece of state no source states is an assumption: ask about
  it, or name it in the report.
- Never write under `.noesis/` yourself, except the working file in the
  scratch directory; the tool stores the design document.
- Never create a design document here: a new design, or an alternative to
  compare, is the `create-design-doc` skill's job. Never change a design
  document's id.
- The diff baseline is the newest system model and nothing else: not
  another design document, not an earlier version of this one, not your
  memory of the code.
- Names are English, or the code's identifiers. Every definition,
  description and scenario step is in the dominant language of the
  design document; do not translate it.
