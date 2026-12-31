---
name: prepare-design-doc
description: Prepare a Noesis design document of a change, new or existing — question the user, then design what the change does to the system model (modules, building blocks, behaviors, rules, scenarios, relations) completely enough to be implemented, and store it. Use when the user asks to design a change, model it, plan its implementation, write, revise, extend or correct its design doc, apply feedback to one, or compare alternative designs. For early or partial requirements, use prepare-requirements.
argument-hint: [change-id] [design-doc-id] [instructions]
---

# Prepare a design document

Question the user until the change is clear, then design it as a diff against
the newest system model. The result is implemented as written, so it is
precise, complete and consistent. A gap is an exception the user knows about.

Read these in `${CLAUDE_PLUGIN_ROOT}/skills/shared/` when a step names them:
`interview.md`, `modelling.md`, `format.md`.

## Steps

1. **Find the place.** `list_changes`, then `list_design_docs_in_change`. Use
   what the user named; ask when several fit. For work with no change yet, use
   the `add-change` skill. Decide what this is:
   - **A new design document**: the change has none, or the user wants another.
   - **A revision**: the user means an existing one. When it is marked
     implemented, ask whether they want a new one for the follow-up instead.
   - **Alternatives**: the user asks for several designs to compare. Read
     `references/alternatives.md` after step 2.
2. **Interview.** Read `interview.md` and `modelling.md` and follow the
   interview through all levels. Start from the elements of the design buffer
   that are about this change: the buffer does not say which change an element
   is for, so judge by its meaning and ask when unsure. Ask the user the
   questions their texts hold as `Open question: …`. For a revision, read the
   document first (`get_design_doc_in_change` with a `workingFile`) and ask
   only about what the request reaches. Go on when no open question is left
   whose answer would change the design, or the user decides to leave it open.
3. **Design the structure.** Decide it yourself: which blocks hold the state,
   which behavior keeps which rule, what is called and what is announced. Ask
   only when options differ in what the business can see, such as another
   module showing the change only a moment later (eventual consistency), or in
   a lasting trade-off, such as a new root module. Then show the outline,
   names only, with the existing and pending rules it affects and how, and get
   the user's yes before you work out the details.
4. **Write.** Read `format.md`, and `references/description.md` for the
   overview, which is the `description` of the document. Beyond the elements
   of the interview the design holds:
   - for each new block its state, for each new behavior its inputs, output
     and the behaviors it calls;
   - the existing behaviors that change, with the rules they gain or lose;
   - a sequence diagram for each new use case, an entity diagram for each new
     aggregate.

   In a revision, fetch the working file again and edit it in place: people
   edit the document in the page, and saving replaces it whole. Change what the
   request reaches and what depends on it (relations, ids beneath a renamed
   element, diagrams, scenarios, rationales, problems, the overview) and leave
   the rest as it is.

5. **Cross-check** with the lists in `interview.md` and `format.md`. Then walk
   each process scenario through the design, call by call: every value a
   behavior needs comes from its input, its state or something it calls, and
   every actor learns what they need for their next step.
6. **Show your readings, and stop.** The yes to the outline covered names only.
   In one message, tell the user in plain words each reading you listed, every
   assumption the overview holds, technical ones in a line each, what
   did not work out, and what differs from anything you told them before. Ask
   about those the business would notice (an amount, a limit, a rounding, who
   may do what, who is told) and about what nobody was asked yet, with your
   recommendation, and wait for the answer even when you expect a yes. Only a
   draft without readings goes on at once. What the user confirms about
   behavior becomes a rule or a scenario; the rest is an assumption in the
   overview. When the answers lead to new readings, show those the same way.
7. **Save** with `create_design_doc_in_change` or
   `update_design_doc_in_change`. Then fetch the design buffer again and remove
   what you took up, except what the rest of it still refers to, with
   `update_design_buffer`.
8. **Report**, briefly: the id; what is still open, and whether it must be
   answered before the design is implemented; every assumption; conflicts with
   other pending designs; what the design adds, changes and removes, with
   anything outside the request; the module dependencies it adds or removes
   (`get_design_doc_dependencies_in_change`); what is left to the documents.
   Claim only what the saved document or a tool's answer shows.

## Rules

- Rules, limits and states come from the user or a source. Structure is yours,
  scope is not: design the least that meets the rules, with no option, setting
  or safeguard nobody asked for. Name what you had to assume in the overview.
- Design from the interview and what the Noesis tools answer. Read code or any
  other source only with the user's permission, as `interview.md` says; what
  you cannot find out is a question or a named assumption.
- The baseline is the newest system model only. When the design needs an
  element that another pending design adds, ask whether to extend that design
  or to add the element here too.
- Write nothing under `.noesis/` except working files.
