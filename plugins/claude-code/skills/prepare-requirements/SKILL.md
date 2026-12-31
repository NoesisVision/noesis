---
name: prepare-requirements
description: Turn raw business input — an idea, a request, notes, a transcript, a spec — into structured requirements in the Noesis design buffer - problems, actors, processes, behaviors, rules, scenarios and open questions, checked against the system model and pending designs. Gaps are allowed and marked. Use when the user wants to gather, collect, clarify, refine or note down requirements, or explore an idea, before it is ready to be designed and implemented. For a design to implement now, use prepare-design-doc.
argument-hint: [what is needed, or files to read]
---

# Prepare requirements

Question the user, structure what is known so far and keep it in the design
buffer, as a starting point for a later design document. A person reviews it,
so say what is known and mark what is not. A gap is fine; a guess that looks
like a fact is not.

Read these in `${CLAUDE_PLUGIN_ROOT}/skills/shared/` when a step names them:
`interview.md`, `modelling.md`, `format.md`.

## Steps

1. **Interview.** Read `interview.md` and `modelling.md` and follow the
   interview. Spend the questions on levels 1 to 3 and on the rules that shape
   the behavior most. Stop when the picture is coherent, when the user cannot
   answer more, or when they want to stop.
2. **Choose the detail.** Model what can be seen from outside: problems,
   decisions, actors, manual processes, use cases, rules, scenarios. A use
   case is a behavior of the application service closest in meaning, or of a
   new one. Leave out what is inside (aggregates, state, inputs, calls,
   diagrams) unless the user gave it or a rule cannot be said without it. Ask
   before you add a root module.
3. **Write.** Read `format.md`. Call `get_design_buffer` with a
   `workingFile` and edit that file: what waits there belongs to someone, so
   change only what this request is about. When the request continues
   something in the buffer, revise those elements instead of adding similar
   ones.
4. **Cross-check** with the lists in `interview.md` and `format.md`. Then stop
   for one last round before you save: contradictions, also with a rule the
   model has, your readings and the gaps nobody was asked about, the ones that
   shape the most first. Skip it only when there are none or the user wants to
   stop. What stays unanswered is an open question on the element that rests on
   it, a reading as "is it so that …?". What is out of scope stands in the
   definition of the problem.
5. **Save** with `update_design_buffer`.
6. **Report**, briefly: what was added and changed, by name; the open
   questions, all of them, the ones that block a design first, each with who
   can answer; conflicts with the model or a pending design; anything left out
   because it is not part of a model, such as a response time.

## Rules

- Everything in the buffer comes from the user, their sources or the system
  model. What you had to assume, and a conflict nobody settled, stand there as
  open questions, not only in your report.
- Do not create a change or a design document. When the user is ready to
  design, point to `prepare-design-doc`.
- Write nothing under `.noesis/` except the working file.
