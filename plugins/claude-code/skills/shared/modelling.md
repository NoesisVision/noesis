# Modelling

What each element means here and how to choose it. `format.md` says how to
write it down.

## Problems and decisions

- A **problem** is a pain or a job to be done in the stakeholder's words,
  never a solution: "Part of an order cannot be refunded", not "No refund
  endpoint". One for each distinct pain; a stated goal is the problem of
  lacking it. Problem and stakeholder come from the user or a source. When
  the user cannot name anybody either, leave `stakeholder` empty (`""`) and say
  so in the report.
- A **decision** is a choice the user or a source made after weighing real
  alternatives, worth explaining to someone who asks later why it is so. Name
  it as what was decided and relate it to the elements the choice is about,
  not to everything inside them. The rationale is the user's: what you wrote
  to recommend an option is not their reason. When nobody said why, ask; when
  nobody can say, it is not a decision. How the business works is a rule, even
  when it was the answer to a question of yours with options. Your own
  modelling choice is an assumption.

## Actors and manual processes

- An **actor** is a human role, never a system, module or scheduler. Reuse the
  model's names. A department ("the warehouse") is not a role yet: ask who.
- A **manual process** is one goal actors reach, named as the work: "Refund a
  returned order". It invokes behaviors of application services, and so do
  its actors. Nothing joins an actor to a process; the scenarios of the
  process say who does what, one `when` for each step an actor takes.
- What no person starts (an event, a schedule, another system) has no actor
  and no manual process.

## Modules and building blocks

- A root module is a bounded context. A module is named for a business
  capability, never for a technical layer. Use an existing module first; add
  one only for a cohesive group of blocks, under the closest broader concept.
  A new root module needs the user's approval.
- Types: `aggregate`, `entity`, `value_object`, `domain_service`,
  `application_service`, `repository`, `factory` as in DDD; `command`,
  `query`, `event` for messages (an event in the past tense, with the least
  its readers need); `dto` for data without behavior; `gateway` to another
  module or system, `provider` of data such as time, `publisher` of events;
  `in_adapter`, `out_adapter`, `technical_service` for infrastructure.
- Group cohesive use cases as behaviors of one application service. Prefer
  extending a block to adding a similar one.
- When a slot may hold one of several blocks, type it by a base block they
  `extend`, if the domain knows such a concept.
- Rows of a table are building blocks only when each has behavior of its own.
  Otherwise they are state, or data.

## Rules

One rule for each requirement statement: named as a sentence, described by
what holds. `rationale` only when someone gave it. Pick the kind by what the
rule does when its behavior runs:

| `kind`          | The rule                                         | Ask                                                                                                                         |
| --------------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| `validation`    | refuses a request, and nothing changes           | What is refused, for whom, and who may make an exception? What must they learn, and who else?                               |
| `state_change`  | says which transitions are allowed               | From which states? Who may, and who may not? What is recorded? Can it be undone?                                            |
| `computation`   | derives a value                                  | What exactly is counted, in which unit? Net or gross? Rounded how, and at which step? A worked example that needs rounding? |
| `post`          | must hold or happen afterwards                   | Who must learn of it? What must be recorded?                                                                                |
| `coordination`  | orders or ties together work of several blocks   | What if a step fails, runs twice or never, or two run at once?                                                              |
| `configuration` | is a value someone changes without a new release | Who changes it? Does it differ per market, client, order?                                                                   |

- When two kinds fit, it is usually two rules.
- The behavior that governs a rule is the one a test calls to see it hold: the
  use case, or the domain behavior that decides it on its own. An invariant
  kept by several behaviors is one rule governed by each. A rule people keep
  by hand is governed by the manual process.
- A quality or constraint nobody can show in a scenario (response time, a
  platform, a law) is not a rule. Report it as left to the documents.

## Scenarios

- A rule has one scenario, and one more for each edge that matters. A manual
  process has one from start to goal.
- A scenario becomes a test: one fact for each step, concrete values, an
  outcome a test can check. A rule's scenario has one `when`, which calls the
  behavior that governs the rule, and values that would end differently without
  the rule.
- The same action has the same wording in every scenario, and one wording
  never stands for two behaviors: a step definition binds it once.

## Definitions

A definition says what the concept is, for a reader who knows the business
and no code. It never says what the change does to it or how it is built.
