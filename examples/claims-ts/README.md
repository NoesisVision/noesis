# claims-ts

Leave requests of a small company: an employee asks for days off, the
employer accepts, rejects or sends the request back, and the employee
corrects or withdraws it. Days already granted can be given back before
they begin, and a few days a year are taken on demand, with no decision.
A sample repository for the Noesis TypeScript
parser (`docs/plans/code-model-typescript-parser.md`), cut down from the
leave request process of e-nurt. It has a backend, a page, one store in
memory and no integration with anything outside.

The parser does not exist yet, so nothing scans this repository today:
`.noesis/settings.json` names a `typescript` parser the service does not
know. What is here is the code and the tests the parser is to read.

## Running it

```sh
bun install
bun run dev      # http://localhost:3000, reloading; PORT=… for another port
```

Sign in by choosing who you are, at the top of the page: Anna or Piotr, the
employees, or Marta, the employer. There is no password and no identity
provider: the page sends the name in an `x-user` header and the backend
takes it at its word. Everything is forgotten when the process ends.

```sh
bun run check-types
bun run test          # the block specs, then the step and process specs at every layer
bun run test:handler  # one layer: handler, http or ui
```

## Layout

| Path                                | What it is                                                                                   |
| ----------------------------------- | -------------------------------------------------------------------------------------------- |
| `src/backend/core/<module>/domain`  | the model as classes that carry their rules as methods, and the ports                        |
| `src/backend/core/shared`         | what every module may use: `Handler`, `Clock`, the errors, `DateRangeVO` and its input schema |
| `src/backend/core/*/application`    | the use cases: a command's zod schema, one handler alias and one factory a file             |
| `src/backend/adapters/in/api`       | the HTTP API (Hono) and the fake sign-in                                                     |
| `src/backend/adapters/out/memory`   | the store and the people, in memory                                                          |
| `src/backend/boot`, `main.ts`       | the wiring, and the server that also serves the page                                         |
| `src/ui`                            | the page (React), which talks to the API alone                                               |
| `test`                              | below                                                                                        |

## What the parser is to find

`@noesis` tags stand on classes and types, never on a command's schema value.
A domain class's name ends in its kind: `VO` for a value object, `Aggregate`
for an aggregate, `Entity` for an entity (none yet: the one entity each
aggregate has is its root). A domain service has no suffix:

| Tag                            | On                                                                              |
| ------------------------------ | ------------------------------------------------------------------------------- |
| `aggregate`                    | `LeaveRequestAggregate`, `PersonAggregate`                                      |
| `valueObject`                  | `DateRangeVO`, `RequestDraftVO`, `DecisionVO`, `LeaveAllowanceVO`, `RequestIdVO`, `PersonIdVO`, `RequestEventVO`, `PrincipalVO` |
| `domainService`                | `LeavePolicy`                                                                   |
| `command`, `query`             | the input of each handler: a command's type inferred from its schema (`FileRequestCommand` from `FileRequestCommandSchema`), a query's an interface (`ListOwnRequestsQuery`) |
| `applicationService`           | each handler alias (`FileRequestHandler = Handler<FileRequestCommand, LeaveRequestSnapshot>`)  |
| `repository`                   | `RequestsRepository`, `PeopleDirectory`                                         |
| `outAdapter`                   | `InMemoryRequestsRepository`, `FixedPeopleDirectory`                            |
| `inAdapter Leave requests API` | `ApiDeps`, beside `createApi`                                                   |

A use case is the `handle` of its alias: `FileRequestHandler.handle`. A
domain class's behaviors are its methods, static ones among them:
`DateRangeVO.workingDays`, `LeaveRequestAggregate.file`,
`LeaveRequestAggregate.takeOnDemand`, `LeaveRequestAggregate.decide`,
`LeaveRequestAggregate.cancel`, `RequestDraftVO.assess`,
`LeaveAllowanceVO.of`, `LeavePolicy.admit`.

The domain uses no zod. Zod checks the commands alone, where they come in:
the API puts a command's input together from the body and the path, and
parses it with the command's schema. A schema holds what comes from outside
and nothing else; who sends the command is no input, so the API adds them
after parsing, and a command's type is its schema's plus them
(`z.infer<typeof FileRequestCommandSchema> & { principal: PrincipalVO }`).
The principal is what the sign-in makes of a person (`asPrincipal`): their
id and their role, which is all a use case checks (`ensureEmployee`,
`ensureEmployer`).
A command carries plain data (`id` a string, `period` two days), and the
handler turns it into the domain's values (`RequestIdVO.of`, `DateRangeVO.of`).
What leaves the domain, to the API or the store, is a class's snapshot:
plain data (`LeaveRequestSnapshot`). A handler returns the snapshot, never
the aggregate, so an in adapter holds no object it could act on behind the
use case's back; the page reads it, and the store restores a request from
it (`LeaveRequestAggregate.restore`).

## The tests: a spec, and a layer

Three kinds of test, told apart by their file names.

| Kind     | Files                         | Tests                                                             |
| -------- | ----------------------------- | ----------------------------------------------------------------- |
| block    | `test/blocks/*.block.spec.ts` | one building block on its own: a value, the aggregate, an adapter |
| step     | `test/steps/*.step.spec.ts`   | one interaction with one handler                                  |
| process  | `test/processes/*.process.spec.ts` | several interactions someone makes in an order they choose   |

No spec calls `describe` or `it`, and none carries a tag: all three kinds
are told in the DSL of `test/dsl`.

A block or a step spec says the behavior, the rule and the scenario by
name (`test/dsl/spec.ts`), and nothing the scanner needs is in a title. The
behavior is a member of a type, the rule's kind the member of `rule` it is
told with:

```ts
behavior<Commands>('file', () => {
  rule.validation('a request stays within the yearly allowance', () => {
    scenario('refuses more days than are left', async () => {
      const filed = await When(
        'Anna files the whole of April and May',
        anna.do.file(TWO_MONTHS),
      );

      Then('it is refused for exceeding what she has left', () => {
        expect(filed).toEqual(refused('allowance_exceeded'));
      });
    });
  });
});
```

How the three are told:

- **The behavior is `member` of the type named.** `behavior<Owner>('member',
  …)` compiles only for a member of `Owner` that can be called, and only
  with `Owner` named. A step spec names a member of the contract, whose
  type says which block it reaches (`behavior<Commands>('file', …)`, and
  `Reaches<FileRequestHandler, …>` on `Commands.file`). A block spec names
  the block: `behavior<LeaveRequestAggregate>('decide', …)`, the class
  itself for a static member (`behavior<typeof LeaveRequestAggregate>('file',
  …)`), and a module for a function of it (`behavior<typeof api>('createApi',
  …)`, after `import type * as api`).
- **A rule is told by its kind**: `rule.validation`, `rule.stateChange`,
  `rule.post`, `rule.computation`, `rule.coordination` or
  `rule.configuration`, the six kinds of the system model. Each is a
  `Rule<Kind>`, where the scanner reads the kind; the runner still prints
  it (`file > validation: a request stays within the yearly allowance`).
- **A scenario stands in a rule, a rule in a behavior**: `rule` outside a
  `behavior`, or `scenario` outside a `rule`, throws as the file is read.
- **A step spec's steps are a process spec's** (`test/dsl/steps.ts`): a
  `Given` or a `When` takes a `Step`, one interaction by one person, as
  below. Its `When` is the behavior it stands in: a scenario of `file`
  whose `When` takes another member fails, so what is not the behavior is a
  `Given` before it or a check inside a `Then`.
- **A block spec's steps take a function** (`test/dsl/block-steps.ts`): a
  block is exercised by calling it, and nobody acts in a role.

A process spec is told over the contract of `test/contract`: a process
holds paths, each one way through it, and each `When` is one step, made by
the person who calls it in their role:

```ts
/** An employee takes days off, and the employer has the last word. */
manualProcess('Take leave', () => {
  /** The employer grants the days asked for. */
  path('take a vacation', async () => {
    const filed = await annaFilesAWeekInJuly();
    Then('it waits for the employer', () => { … });

    const inbox = done(
      await When('Marta looks at every request', marta.get.allRequests()),
    );
    const decided = done(
      await When(
        'Marta accepts it',
        marta.do.decide(only(inbox).id, { outcome: 'accepted' }),
      ),
    );
    …
  });
  refusal('the employer files a request', async () => {
    const filed = await When(
      'Marta files a week for herself',
      marta.cannot.file(NEXT_WEEK),
    );
    …
  });
});
```

The processes, a spec file each but the first two:

| Process                       | File                               | Paths                                                                                                         | Refusals                                                                 |
| ----------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `Take leave`                  | `leave.process.spec.ts`            | `take a vacation`, `correct a request the employer sent back`, `change plans before the employer answers`     | `the employer files a request`                                           |
| `Check the days left`         | `leave.process.spec.ts`            | `check the days left`                                                                                         |                                                                          |
| `Settle the waiting requests` | `settle-requests.process.spec.ts`  | `accept one request and reject another`, `find nothing waiting`                                               | `an employee decides their own request`, `an employee reads every request` |
| `Cancel granted leave`        | `cancel-leave.process.spec.ts`     | `give the days back`, `take other days instead`, `find it too late to cancel`                                 | `the employer cancels granted leave`                                     |
| `Take leave on demand`        | `leave-on-demand.process.spec.ts`  | `take today off`, `need more days than a year gives on demand`                                                | `the employer takes leave on demand`                                     |

What a spec is told with and what it is told about are apart:

| Path                              | What it is                                                                                         | Knows of leave requests |
| --------------------------------- | -------------------------------------------------------------------------------------------------- | ----------------------- |
| `test/dsl/spec.ts`                | `behavior`, `rule` and its six kinds (`Rule`, `RuleKind`), `scenario`                              | nothing                 |
| `test/dsl/process.ts`             | `manualProcess`, `path`, `refusal`                                                                 | nothing                 |
| `test/dsl/steps.ts`               | `Step`; `Given`, `When`, `Then` over steps; `Reaches`                                              | nothing                 |
| `test/dsl/block-steps.ts`         | `Given`, `When`, `Then` over functions, for a block spec                                           | nothing                 |
| `test/dsl/actors.ts`              | `Does`, `Gets`, `Cannot` and the `Actor` made of them, over any commands, queries and roles        | nothing                 |
| `test/dsl/outcome.ts`             | `Outcome`, `done`, `refused`, `only`                                                               | nothing                 |
| `test/contract/leave-requests.ts` | the interactions (`LeaveRequests`, `Commands`, `Queries`), their views, and `ROLES`                | everything              |
| `test/contract/actors.ts`         | `Actor<'Employee'>` and `actor()`: the DSL's actor over this contract, each step taken by a driver | everything              |

`test/dsl` imports the test runner and nothing else, so it could be lifted
out as a package. Every `@noesis` tag of the tests stands in it.

`anna` is an `Actor<'Employee'>` (`cast` in `test/support/world.ts`): what
she does is under `do`, what she sees under `get`, and what the application
does not let an employee do under `cannot`. The scanner reads the actor of
a step from that type, and the step and its behavior from the member called
(below). The tags it needs stand on the DSL's declarations, once:
`@noesis suite behavior`, `@noesis suite rule` on `Rule`, `@noesis test
scenario`, `@noesis suite process`, `@noesis test path`, `@noesis test
refusal`, `@noesis invokes` on `Reaches` and `@noesis actingAs` on `Does`,
`Gets` and `Cannot`.

How a path is told, each point after the Screenplay pattern's way of
writing what an actor does. A scenario of a step spec is told the same
way, in the same steps:

- **A step is a value.** `anna.do.file(period)` makes a `Step` and takes
  nothing yet; it is taken when it is awaited. `Given` and `When` of the
  DSL accept a `Step` and nothing else, so each holds one interaction by
  one person: a promise, a function or a second call does not compile.
- **A role holds its own interactions.** `ROLES` in
  `test/contract/leave-requests.ts` says what is open to an employee and to the
  employer. `marta.do.file(…)` does not compile; a refusal tries
  `marta.cannot.file(…)`. `actor()` refuses to cast a person in a role
  they do not hold.
- **A `Given` is a step too**: one taken before the path's own begin
  (`Given('next week, which Anna has filed', anna.do.file(NEXT_WEEK))`).
  The process still starts there.
- **A question inside a `Then` is a check**, and no step of the process:
  `anna.get.ownRequests()` at the end of `change plans before the employer
  answers` proves both requests are hers, and nobody chose to look.
- **A person acts on what they have seen.** Marta decides the request her
  inbox showed her (`only(inbox).id`), not the one the spec knows Anna
  filed. Where a path does not show her looking, the id is Anna's.
- **A leg is told once.** `annaFilesAWeekInJuly()` is a function of the
  spec's file that holds a step; two paths start with it, and the scanner
  reads its steps in place of the call. A step spec has legs too:
  `annaHasAGrantedWeek()` of `cancel-request.step.spec.ts` is the two
  `Given`s most of its scenarios begin with.
- **A path or a scenario that fails says how far it got**, each step with
  its role and the member it called:

  ```
  error: Expected it to go through, but it was refused

  The way here:
    When Anna files next week (Employee: file)
    When Marta files too (Employer: file)
  ```

**The spec says what, a driver says how.** Step and process specs are
written against one contract, `test/contract/leave-requests.ts`, in the words of
the domain. Both make an interaction by someone, `anna.do.file(period)`,
through `Commands` and `Queries`, each of which names the step in its first
sentence and the behavior it reaches in its type, once, for every spec and
every layer. A driver carries the same interactions out as `LeaveRequests`,
each made as someone (`app.file(anna, period)`), which no spec calls:

```ts
export interface Commands {
  /** File a request. */
  readonly file: Reaches<
    FileRequestHandler,
    (period: DateRangeInput) => Step<Outcome<RequestView>>
  >;
  …
}
```

Three drivers carry the contract out (`test/drivers`), and `LAYER` picks one
for a run; no spec says which:

| `LAYER`   | Driver              | An interaction is                                                |
| --------- | ------------------- | ---------------------------------------------------------------- |
| `handler` | `handler-driver.ts` | a call of the handler's `handle`                                 |
| `http`    | `http-driver.ts`    | a request to the API, the user in its header                     |
| `ui`      | `ui-driver.tsx`     | what the person does on the page, rendered into a DOM (happy-dom), and what the page then shows |

The ui driver does not touch the DOM itself. It speaks to page objects
(`test/drivers/pages`): `LeaveRequestsPage` for the page, `RequestForm` and
`RequestRow` for its parts. They know where things are on the page and how
a person works them; the driver knows the contract. A label or a selector
that changes is changed in one page object.

All three run on the same backend in memory, at a clock stopped on Monday
2 March 2026.

An interaction ends in an `Outcome`: it went through, or it was refused,
with the codes of the rules the request broke. A refusal with no code means
the act was not open to that person or did not fit the state of things. The
layers say that differently (an error, a 403 or a 409, a button that is not
there), and the contract does not tell them apart: what only one layer shows
is not in a spec every layer runs. Those rules are block specs of the
adapter that has them, as `test/blocks/api.block.spec.ts` is of the API's
statuses.

## What is here on purpose

Cases the parser and the builder have to meet, each small:

- handlers as object literals returned under an alias of `Handler<In, Out>`;
- command types inferred from zod schemas, the schema a value of another
  name (`FileRequestCommandSchema`, `FileRequestCommand`), commands
  extending an untagged base schema (`ExistingRequestCommandSchema`), one of
  them with another schema's shape (`DecideRequestCommandSchema`) and two
  the base itself (`WithdrawRequestCommandSchema`,
  `CancelRequestCommandSchema`), and two commands of one shape, each a
  schema of its own (`FileRequestCommandSchema`, `TakeOnDemandCommandSchema`);
- classes with static factories (`RequestIdVO.mint`, `LeaveRequestAggregate.file`),
  an aggregate with two of them (`file`, `takeOnDemand`), a constructor
  argument with a default (`RequestDraftVO`'s `kind`),
  private `#` state read through getters (`LeaveRequestAggregate.status`), a private
  method (`#move`), and a behavior that calls another class's
  (`LeaveRequestAggregate.file` calls `LeavePolicy.admit`, the domain
  service handed to it, which calls `RequestDraftVO.assess`);
- a file of functions with no type at all (`clock.ts`), which are no
  behaviors: `dayOf` is called from inside one (`LeaveRequestAggregate.file`);
- a class that `implements` a tagged interface;
- an in adapter written as a function (`createApi`) beside its `ApiDeps`;
- `#backend/*`, `#ui/*` and `#test/*` path aliases, and `.ts` in every import;
- a process of one step, and a process of three paths by two actors whose
  merged steps branch (a decision accepts or returns) and loop (`correct a
  request the employer sent back` decides twice), and a refusal beside them;
- a behavior the steps of two processes reach (`DecideRequestHandler.handle`
  and `ListAllRequestsHandler.handle`, from `Take leave` and from `Settle
  the waiting requests`), two people in one role in one path (Anna and
  Piotr, both `Employee`), and a step a path takes twice in a row (`decide`,
  once for each of them);
- a step under `do` that a rule refuses inside a `path`, which is no
  `refusal`, the role being free to take it (`find it too late to cancel`,
  where the path ends there, and `need more days than a year gives on
  demand`, where it begins there);
- a process no step of which is a decision (`Take leave on demand`), and a
  behavior whose rule reads the clock (`LeaveRequestAggregate.cancel`);
- a leg of two `Given`s by two actors (`annaHasAGrantedWeekInJuly`), a
  refusal that begins with a `Given`, and one that begins with a leg;
- the step's actor and behavior in types (`Does<'Employee', …>`,
  `Reaches<FileRequestHandler, …>`), both read through a `Pick` or an
  `Omit` of the contract, the tagged aliases declared in a DSL that is
  generic over the contract, the actor their first argument;
- wrappers of `describe` and `it` that tags make a suite and a test, one of
  them no function but a member of an object, typed by a tagged alias
  whose argument is the rule's kind (`rule.validation`, a
  `Rule<'validation'>`);
- a behavior named by a type argument and a member of it: a member of the
  contract that reaches a block (`behavior<Commands>('file', …)`), an
  instance method, a static one named on `typeof` the class, and a function
  of a module named on `typeof` its namespace import;
- three behaviors in one spec file (`read-requests.step.spec.ts`), and two
  blocks in one (`principal.block.spec.ts`);
- a step handed to `When` as a call, a `Given` that is a step of a path, a
  refusal whose step is typed by `Cannot`, and a leg two paths call;
- scenarios whose steps are values, a scenario's `When` typed by `Cannot`
  (`marta.cannot.file(…)`), a scenario that begins with a leg, and block
  specs whose steps take functions;
- steps whose text is always a literal, and a `Then` body that calls the
  contract, which is no step of a process or of a scenario.
