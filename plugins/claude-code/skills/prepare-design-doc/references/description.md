# The overview

The `description` of a design document is what a reader sees first: a short
guide to its changes in the model, from the general to the particular. At most
about 60 lines of Markdown, usually far fewer; no tables, no diagrams.

1. What the change does to the model, in one or two sentences.
2. Where it lands: the modules it adds or changes, and the problem each
   answers.
3. Where to start reading: the two to five elements the rest hangs on, one
   line each.
4. Around them: supporting elements in groups, and what changes in each
   modified element and why.
5. Every assumption, open question and conflict with another pending design,
   and what is left for later.

- State what the design shows or a source says. Give a reason only when a
  source gives it, and link the problem or decision or name the source.
- Do not explain the domain, argue for the design or repeat the documents.
- Link each element, problem and decision the first time you name it:
  `[Refund](noesis:building_block|sales.refunds.Refund)`, with angle brackets
  when the id has a space, and the id as it is, with nothing escaped:
  `[Paid orders only](<noesis:rule|sales.orders.Paid orders only>)`,
  `[Money comparison](<noesis:behavior|sales.Money.operator >>)`.
