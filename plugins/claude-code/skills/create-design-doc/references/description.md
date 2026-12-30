# Writing the design document's description

What the description must be — its form, its length and how a link is
written — is stated once, in the contract: the `description` of the
`description` field in `design-document.schema.json`. This file says how to
write one that meets it.

The description is the design document's overview: the first thing a reader
sees when they open the design, before the tree of what it changes. It is a
short guide to reading the changes in the model, from the general to the
particular: a skeleton the reader hangs their own understanding on while
they walk the elements. It speaks the model's language, names building
blocks and behaviors as the design does, and links them.

Readers learn the domain from the requirements view and the change's
documents; the overview does not teach it again. It says what changes in the
model and which problem or requirement each change answers, nothing more.

## Facts only

- Every sentence states something the design itself shows (a module, a
  building block, a behavior, a rule, an event) or something a source
  states.
- Give a reason only when a source states it, and cite the source: link the
  problem (`<noesis:problem|…>`) or the decision (`<noesis:decision|…>`),
  or name the requirement or decision id the
  document carries (`FR-PRE-009`, "spec, A3"). Without a source, state the
  fact and no reason.
- Cite a source only for what it states itself. A choice the design makes
  beyond its sources, which you report as an assumption, is stated as the
  design's own, without a citation: when a requirement asks to check
  authors and the design checks reviewers too, cite it for the authors only.
- No rationale, trade-offs or alternatives of your own, no adjectives that
  judge the design, no restating of the documents.

## Order: from the general to the particular

1. **In one or two sentences**, what the change does to the model.
2. **Where it lands**: the modules the design adds or changes, each with
   the problem or requirement it serves.
3. **Where to start reading**: the two to five elements the rest hangs on
   (an aggregate, the service that runs the use case, the port to another
   context, the union a variant joins), in the order to read them, one line
   each: what it is in this change and what it answers.
4. **Around them**, in a line or two each: the elements that support the
   core (the value objects, the events, the ports), grouped, not listed
   one by one. A modified element says in a few words what changes in it.
5. **Left for later**, when the sources say so: what is out of scope and
   which use case, change or open issue settles it.

## Shape

- Within the length the contract sets; most designs need far less. The tree
  and the requirements view carry the detail.
- Markdown: a few `#` headings or bold lead-ins, short lists, no tables.
- In the dominant language of the sources, like every other description.

## Links

Write links as the contract says, to elements, problems and decisions.

- **Elements:** the label is the element's name, or `Block.behavior` for a
  behavior. An element opens in the model view. A piece of state, an input
  or an output is a relation and has no id: name it in words beside its
  element's link. A rule or a scenario is linked like any element, the
  label its name; it opens at the first behavior it is shown under.
- **An id with a space in it** — a rule's or a scenario's, whose name is a
  sentence, or a block's like `Order Repository` — goes in angle brackets:
  `[Paid orders only](<noesis:rule|sales.orders.Paid orders only>)`. A
  link's target holds no space otherwise.
- **Problems and decisions:** link every problem and decision the design
  states where a change answers it. Both open in the requirements view.
- Link what the design adds, modifies or removes. Link
  an element of the system model the design leaves unchanged only when the
  overview names it; never an id the design and the model do not have.
- Link each element, problem or decision the first time it is named.
