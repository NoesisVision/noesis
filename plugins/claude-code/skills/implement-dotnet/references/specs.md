# Writing the generated specs

The scaffold writes rules, scenarios and step texts. You replace each `TODO`
with what the step does. Texts and their order stay as designed.

## Steps

How steps, `out var`, refusals and drivers work: sections "Scenarios" and
"Drivers" of the skill `write-dotnet-specs`, `../write-dotnet-specs/SKILL.md`
from the folder of this skill. After
the step text comes the behavior and its input, or on a subject a lambda; `When`
of a rule takes only the input. In a manual process the actor comes first.

```csharp
.Given("an order of a client", ServiceBehaviors.CreateOrder, new CreateOrder(client), out var order)
.When("the client cancels the order", new CancelOrder(order.OrderId, "Mistake"), out var cancelled)
.Then("the order is cancelled today", cancelled.CancelledOn == Today)
```

- For a refused input check which member is refused too:
  `ThenThrows<InputValidationException>(text, refusal => …)`.
- A `Given` never checks a condition. On a subject use `Assert` in its lambda;
  through a driver make the fact with a behavior that fails when it cannot.
- **An event handler** is driven like a use case, but only in the container.
  Register it in the test application.
- **A designed event no scenario mentions** still needs a proof: add a step that
  reads the announcement to a scenario of the behavior that makes it.
- **A check that needs a query** takes two steps: one of your own that asks and
  gives `out var`, then the designed one with the condition. The comparison
  accepts added steps.
- **A step that needs several calls**, such as "51 orders of a client", or a
  fact nobody causes, such as "the second save fails", is a behavior of a test
  class in `Support`, registered in the test application, with its declaration
  beside it, as the project does for its clock.
- **A step at a moment**, such as "the check runs on 16 March", takes a step of
  your own before it that sets the clock.
- **A step of another system in a manual process** still needs an actor: declare
  one with the name of that system.
- **A step that is true from the start**, such as "a client without orders", is
  a query that shows it, or the creation of the ids the scenario uses.
- **A unique value named in the text**, such as a code, differs between tests:
  they share one database. Keep the text, generate the value. A rule about
  everything stored, such as a list or a count, needs a store that no other
  test writes to at the same time, cleared before each scenario.
- **"At the same time"** is a behavior of a test class that runs both calls in
  parallel. Prove the refusal with a second, deterministic test: two copies
  loaded, both saved.

## Wrong input

- **A value object that refuses its value** throws where it is created, before
  `When` runs. Declare a behavior of a test class that takes the raw values and
  creates it inside, registered as above, and a second `Rule` field for it with
  the text of the designed rule as its name.
- **JSON can leave a member out.** For each new enum, and each value object with
  several members, test over HTTP that a missing member is refused and does not
  become a zero or the first value.

## Levels

A use case spec runs through the container and over HTTP. Behaviors of test
classes, such as the clock or recorded announcements, have no endpoint and run
only in the container: the plan gives such rules a class with `, application`.

Add each new repository or finder to the fakes of the test application, keeping
its designed order, limits and refusals, and each new table to the test
database. New SQL that no scenario reaches over HTTP gets a test of its own
beside the existing ones.

## Does the spec prove the rule?

Take the rule out of the code in your mind: the scenario must fail. Watch for
data that is right by chance, such as ids that grow with time in a rule about
order, and limits checked on one side only. A step that cannot be written as
designed is a gap to report, never a reason for a weaker check.
