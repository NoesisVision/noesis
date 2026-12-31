# Format

A design document and the design buffer are both a diff against the newest
system model, written as JSON. A design document also has a `name`, a
`description` and `implemented`, plain values; the buffer has none of them.
Write a new one beside the working file of the model, or in the session folder
the `path` of the saving tool names; the folder changes with the session, so
keep a script that builds the file outside `.noesis/`.
The service checks the file and answers with what to fix: fix every line and
call again. When a line is about something outside the request, usually an
element the newest scan no longer has, ask the user before you change it, or
repair it and report it when the business would not notice. What a repair
leaves unsolved belongs in the overview too.
Search `design-document.schema.json` (230 KB, in the plugin's `contracts/`)
only when an answer is not clear; `design-document.example.json` beside it is
a complete example.

## Elements

Ten lists, each `{ "added": [], "modified": [], "removed": [] }`; leave out
what is empty. The list, the id and the fields of its elements, every field
written `{ "value": … }`:

```text
problems         problem|<name>                        name, stakeholder, definition
decisions        decision|<name>                       name, circumstances, options, choice
modules          module|<path>                         name, definition, diagram
buildingBlocks   building_block|<module path>.<name>   name, type, definition, diagram
behaviors        behavior|<block path>.<name>          name, definition, diagram
rules            rule|<module path>.<name>             name, kind, description, rationale
scenarios        scenario|<rule path>.<name>           name, description, steps
                 scenario|<process name>.<name>
actors           actor|<name>                          name, definition
manualProcesses  manual_process|<name>                 name, definition
relations        no id, see below
```

- `name` is the last segment of the id and holds no `.` or `|`. Names are
  English, in the casing of the model's ids. All other text is in the
  language of the user's input.
- A rule's module is that of the behavior that governs it or, when only a
  manual process does, of the behavior the process invokes closest to it.
- `options`: `[{ "name", "description" }]`. `choice`: `{ "option",
  "rationale" }`, the option by its name. `steps`: `[{ "kind": "given" |
  "when" | "then", "text" }]`, without the keyword in the text. A scenario's
  `description` says in one sentence what it shows.
- `diagram`: Mermaid source without the fence, starting with `accTitle:`
  under the diagram type.

## Relations

`{ "kind", "from", "to" }`, both ends in this diff or in the model.

| Kind                                                               | From, to                                                                                    |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| `module_contains_module`, `module_contains_block`, `exposes`       | holder, held: one for every added behavior, block and module but a root one                 |
| `extends`                                                          | block, base block                                                                           |
| `has_state`                                                        | block, type; with `name`, `cardinality`                                                     |
| `has_input`                                                        | behavior, type; with `name`, `cardinality`, `position` from 1                               |
| `has_output`                                                       | behavior, type; `name` is `"result"`; at most one                                           |
| `behavior_invokes_behavior`                                        | caller, called; with `order` from 1                                                         |
| `behavior_governs_rule`, `process_governs_rule`                    | at least one for every added rule                                                           |
| `scenario_illustrates_rule`, `scenario_illustrates_manual_process` | one for every added scenario                                                                |
| `actor_invokes_behavior`, `manual_process_invokes_behavior`        | one for each pair                                                                           |
| `decision_solves_problem`, `decision_shapes_element`               | decision, its problem or what it shapes: a module, block, behavior or process, never a rule |

A type is a building block or `primitive|` and one of `string`, `integer`,
`decimal`, `boolean`, `date`, `datetime`, `duration`, `uuid`; never a
collection. `cardinality` is `"1"`, `"0..1"` or `"*"`. In the slots
(`has_*`), `to`, `cardinality` and `position` are written `{ "value": … }`,
and so is `order`:

```json
{
  "kind": "has_input",
  "from": "behavior|sales.refunds.Refund.issue",
  "name": "lines",
  "to": { "value": "building_block|sales.refunds.RefundLine" },
  "cardinality": { "value": "*" },
  "position": { "value": 2 }
}
```

## Added, modified, removed

- **Added**: not in the model. Every field has a value, except `diagram` and
  `rationale`.
- **Modified**: in the model. The id and only the fields that change; the id
  alone when only its relations change; of a relation what names it (for a
  slot `kind`, `from`, `name`) and the fields that change. A scenario's `description` then
  starts with `Change note: ` and says why.
- **Removed**: in the model. The id as a plain string, or a relation's `kind`,
  `from`, `to` and, for a slot, `name`. Remove what is inside and every
  relation to it too.
- A rename is a removal and an addition. A relation other than a slot or a
  call does not change: remove it and add another.
- An element only a pending design adds is not in the model yet. Problems and
  decisions are: they join it as soon as a design document is saved. Refer to
  them instead of adding them again; those this document added stay `added`.

## Open questions

`Open question: <question>? (<who can answer>)`, when another answer would
change an element. Name only somebody the user said can answer it, else write
`(not named yet)`.

- In the buffer: the last line of the `definition` or `description` of the
  added element it is about, or of the problem when the model already has that
  element or there is none for it yet. For a decision, of its `circumstances`.
- In a design document: in the overview, as definitions end up in the code.

## Fields a person wrote

A field with `"author": "human"` was written or accepted by a person in the
Noesis page. List them after you fetch a working file:

`bun "<absolute path of this folder>/scripts/human-fields.ts" "<working file>"`

Ask before you change, move, rename or delete one, quoting it and what you
propose. After a yes, write it without `author`. Leave every other one exactly
as it is, `author` included. Never write `author` yourself.

## Check before saving

`bun "<absolute path of this folder>/scripts/check-design.ts" "<working file>" "<model working file>"`

It writes its answer to a file beside the working file, `<name>.check.txt`,
and prints the path. It finds empty texts, rules without a scenario or a
behavior, additions the model already has, relations to what is removed or
unknown, wrong numbering of inputs, repeated relations, dead links. Then it
lists the open questions and the added rules, with what to ask of each kind,
for the cross-check in `interview.md`, which it does not replace.
Leave out the model when there is none. Run it on the final file, and save
only after you have read that file whole.
