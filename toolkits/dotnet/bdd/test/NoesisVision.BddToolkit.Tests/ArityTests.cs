namespace NoesisVision.BddToolkit.Tests;

/// <summary>Every number of inputs, 0 to 7, of a behavior of a block and of a step.</summary>
public sealed class ArityTests
{
    private static readonly Behavior<Nothing, Nothing> Set0 = Bdd.Behavior((Inputs inputs) => inputs.Set());
    private static readonly Behavior<int, Nothing> Set1 = Bdd.Behavior((Inputs inputs, int a) => inputs.Set(a));
    private static readonly Behavior<(int, int), Nothing> Set2 = Bdd.Behavior((Inputs inputs, int a, int b) => inputs.Set(a, b));
    private static readonly Behavior<(int, int, int), Nothing> Set3 = Bdd.Behavior((Inputs inputs, int a, int b, int c) => inputs.Set(a, b, c));
    private static readonly Behavior<(int, int, int, int), Nothing> Set4 = Bdd.Behavior((Inputs inputs, int a, int b, int c, int d) => inputs.Set(a, b, c, d));
    private static readonly Behavior<(int, int, int, int, int), Nothing> Set5 = Bdd.Behavior((Inputs inputs, int a, int b, int c, int d, int e) => inputs.Set(a, b, c, d, e));
    private static readonly Behavior<(int, int, int, int, int, int), Nothing> Set6 = Bdd.Behavior((Inputs inputs, int a, int b, int c, int d, int e, int f) => inputs.Set(a, b, c, d, e, f));
    private static readonly Behavior<(int, int, int, int, int, int, int), Nothing> Set7 = Bdd.Behavior((Inputs inputs, int a, int b, int c, int d, int e, int f, int g) => inputs.Set(a, b, c, d, e, f, g));

    private static readonly Behavior<Nothing, int> Digits0 = Bdd.Behavior((Inputs inputs) => inputs.Digits());
    private static readonly Behavior<int, int> Digits1 = Bdd.Behavior((Inputs inputs, int a) => inputs.Digits(a));
    private static readonly Behavior<(int, int), int> Digits2 = Bdd.Behavior((Inputs inputs, int a, int b) => inputs.Digits(a, b));
    private static readonly Behavior<(int, int, int), int> Digits3 = Bdd.Behavior((Inputs inputs, int a, int b, int c) => inputs.Digits(a, b, c));
    private static readonly Behavior<(int, int, int, int), int> Digits4 = Bdd.Behavior((Inputs inputs, int a, int b, int c, int d) => inputs.Digits(a, b, c, d));
    private static readonly Behavior<(int, int, int, int, int), int> Digits5 = Bdd.Behavior((Inputs inputs, int a, int b, int c, int d, int e) => inputs.Digits(a, b, c, d, e));
    private static readonly Behavior<(int, int, int, int, int, int), int> Digits6 = Bdd.Behavior((Inputs inputs, int a, int b, int c, int d, int e, int f) => inputs.Digits(a, b, c, d, e, f));
    private static readonly Behavior<(int, int, int, int, int, int, int), int> Digits7 = Bdd.Behavior((Inputs inputs, int a, int b, int c, int d, int e, int f, int g) => inputs.Digits(a, b, c, d, e, f, g));

    private static readonly Behavior<Nothing, Nothing> SetAsync0 = Bdd.Behavior((Inputs inputs) => inputs.SetAsync());
    private static readonly Behavior<int, Nothing> SetAsync1 = Bdd.Behavior((Inputs inputs, int a) => inputs.SetAsync(a));
    private static readonly Behavior<(int, int), Nothing> SetAsync2 = Bdd.Behavior((Inputs inputs, int a, int b) => inputs.SetAsync(a, b));
    private static readonly Behavior<(int, int, int), Nothing> SetAsync3 = Bdd.Behavior((Inputs inputs, int a, int b, int c) => inputs.SetAsync(a, b, c));
    private static readonly Behavior<(int, int, int, int), Nothing> SetAsync4 = Bdd.Behavior((Inputs inputs, int a, int b, int c, int d) => inputs.SetAsync(a, b, c, d));
    private static readonly Behavior<(int, int, int, int, int), Nothing> SetAsync5 = Bdd.Behavior((Inputs inputs, int a, int b, int c, int d, int e) => inputs.SetAsync(a, b, c, d, e));
    private static readonly Behavior<(int, int, int, int, int, int), Nothing> SetAsync6 = Bdd.Behavior((Inputs inputs, int a, int b, int c, int d, int e, int f) => inputs.SetAsync(a, b, c, d, e, f));
    private static readonly Behavior<(int, int, int, int, int, int, int), Nothing> SetAsync7 = Bdd.Behavior((Inputs inputs, int a, int b, int c, int d, int e, int f, int g) => inputs.SetAsync(a, b, c, d, e, f, g));

    private static readonly Behavior<Nothing, int> DigitsAsync0 = Bdd.Behavior((Inputs inputs) => inputs.DigitsAsync());
    private static readonly Behavior<int, int> DigitsAsync1 = Bdd.Behavior((Inputs inputs, int a) => inputs.DigitsAsync(a));
    private static readonly Behavior<(int, int), int> DigitsAsync2 = Bdd.Behavior((Inputs inputs, int a, int b) => inputs.DigitsAsync(a, b));
    private static readonly Behavior<(int, int, int), int> DigitsAsync3 = Bdd.Behavior((Inputs inputs, int a, int b, int c) => inputs.DigitsAsync(a, b, c));
    private static readonly Behavior<(int, int, int, int), int> DigitsAsync4 = Bdd.Behavior((Inputs inputs, int a, int b, int c, int d) => inputs.DigitsAsync(a, b, c, d));
    private static readonly Behavior<(int, int, int, int, int), int> DigitsAsync5 = Bdd.Behavior((Inputs inputs, int a, int b, int c, int d, int e) => inputs.DigitsAsync(a, b, c, d, e));
    private static readonly Behavior<(int, int, int, int, int, int), int> DigitsAsync6 = Bdd.Behavior((Inputs inputs, int a, int b, int c, int d, int e, int f) => inputs.DigitsAsync(a, b, c, d, e, f));
    private static readonly Behavior<(int, int, int, int, int, int, int), int> DigitsAsync7 = Bdd.Behavior((Inputs inputs, int a, int b, int c, int d, int e, int f, int g) => inputs.DigitsAsync(a, b, c, d, e, f, g));

    private static readonly Behavior<Nothing, Nothing> SetValueTask0 = Bdd.Behavior((Inputs inputs) => inputs.SetValueTask());
    private static readonly Behavior<int, Nothing> SetValueTask1 = Bdd.Behavior((Inputs inputs, int a) => inputs.SetValueTask(a));
    private static readonly Behavior<(int, int), Nothing> SetValueTask2 = Bdd.Behavior((Inputs inputs, int a, int b) => inputs.SetValueTask(a, b));
    private static readonly Behavior<(int, int, int), Nothing> SetValueTask3 = Bdd.Behavior((Inputs inputs, int a, int b, int c) => inputs.SetValueTask(a, b, c));
    private static readonly Behavior<(int, int, int, int), Nothing> SetValueTask4 = Bdd.Behavior((Inputs inputs, int a, int b, int c, int d) => inputs.SetValueTask(a, b, c, d));
    private static readonly Behavior<(int, int, int, int, int), Nothing> SetValueTask5 = Bdd.Behavior((Inputs inputs, int a, int b, int c, int d, int e) => inputs.SetValueTask(a, b, c, d, e));
    private static readonly Behavior<(int, int, int, int, int, int), Nothing> SetValueTask6 = Bdd.Behavior((Inputs inputs, int a, int b, int c, int d, int e, int f) => inputs.SetValueTask(a, b, c, d, e, f));
    private static readonly Behavior<(int, int, int, int, int, int, int), Nothing> SetValueTask7 = Bdd.Behavior((Inputs inputs, int a, int b, int c, int d, int e, int f, int g) => inputs.SetValueTask(a, b, c, d, e, f, g));

    private static readonly Behavior<Nothing, int> DigitsValueTask0 = Bdd.Behavior((Inputs inputs) => inputs.DigitsValueTask());
    private static readonly Behavior<int, int> DigitsValueTask1 = Bdd.Behavior((Inputs inputs, int a) => inputs.DigitsValueTask(a));
    private static readonly Behavior<(int, int), int> DigitsValueTask2 = Bdd.Behavior((Inputs inputs, int a, int b) => inputs.DigitsValueTask(a, b));
    private static readonly Behavior<(int, int, int), int> DigitsValueTask3 = Bdd.Behavior((Inputs inputs, int a, int b, int c) => inputs.DigitsValueTask(a, b, c));
    private static readonly Behavior<(int, int, int, int), int> DigitsValueTask4 = Bdd.Behavior((Inputs inputs, int a, int b, int c, int d) => inputs.DigitsValueTask(a, b, c, d));
    private static readonly Behavior<(int, int, int, int, int), int> DigitsValueTask5 = Bdd.Behavior((Inputs inputs, int a, int b, int c, int d, int e) => inputs.DigitsValueTask(a, b, c, d, e));
    private static readonly Behavior<(int, int, int, int, int, int), int> DigitsValueTask6 = Bdd.Behavior((Inputs inputs, int a, int b, int c, int d, int e, int f) => inputs.DigitsValueTask(a, b, c, d, e, f));
    private static readonly Behavior<(int, int, int, int, int, int, int), int> DigitsValueTask7 = Bdd.Behavior((Inputs inputs, int a, int b, int c, int d, int e, int f, int g) => inputs.DigitsValueTask(a, b, c, d, e, f, g));

    private static readonly Rule<Nothing, int> Rule0 = Bdd.Rule(RuleKind.Computation).For(Digits0);
    private static readonly Rule<(int, int), int> Rule2 = Bdd.Rule(RuleKind.Computation).For(Digits2);
    private static readonly Rule<(int, int, int), int> Rule3 = Bdd.Rule(RuleKind.Computation).For(Digits3);
    private static readonly Rule<(int, int, int, int), int> Rule4 = Bdd.Rule(RuleKind.Computation).For(Digits4);
    private static readonly Rule<(int, int, int, int, int), int> Rule5 = Bdd.Rule(RuleKind.Computation).For(Digits5);
    private static readonly Rule<(int, int, int, int, int, int), int> Rule6 = Bdd.Rule(RuleKind.Computation).For(Digits6);
    private static readonly Rule<(int, int, int, int, int, int, int), int> Rule7 = Bdd.Rule(RuleKind.Computation).For(Digits7);

    private static readonly ManualProcess Summing = Bdd.ManualProcess();
    private static readonly Actor Clerk = Bdd.Actor();

    private readonly Inputs _inputs = new();

    [Fact]
    public Task ABehaviorAndAStepTakeEveryNumberOfInputs() => Bdd.Scenario()
        .Rule(Rule0).On(_inputs)
        .Given("0", Set0).Given("set 0", Set0, out var set0)
        .And("1", Set1, 1).And("set 1", Set1, 1, out var set1)
        .Given("2", Set2, 1, 2).Given("set 2", Set2, 1, 2, out var set2)
        .And("3", Set3, 1, 2, 3).And("set 3", Set3, 1, 2, 3, out var set3)
        .Given("4", Set4, 1, 2, 3, 4).Given("set 4", Set4, 1, 2, 3, 4, out var set4)
        .And("5", Set5, 1, 2, 3, 4, 5).And("set 5", Set5, 1, 2, 3, 4, 5, out var set5)
        .Given("6", Set6, 1, 2, 3, 4, 5, 6).Given("set 6", Set6, 1, 2, 3, 4, 5, 6, out var set6)
        .And("7", Set7, 1, 2, 3, 4, 5, 6, 7).And("set 7", Set7, 1, 2, 3, 4, 5, 6, 7, out var set7)
        .When("nothing is summed", out var nothing)
        .Then("0", Digits0, out var sum0)
        .And("1", Digits1, 1, out var sum1)
        .And("2", Digits2, 1, 2, out var sum2)
        .And("3", Digits3, 1, 2, 3, out var sum3)
        .And("4", Digits4, 1, 2, 3, 4, out var sum4)
        .And("5", Digits5, 1, 2, 3, 4, 5, out var sum5)
        .And("6", Digits6, 1, 2, 3, 4, 5, 6, out var sum6)
        .And("7", Digits7, 1, 2, 3, 4, 5, 6, 7, out var sum7)
        .And("every input is in its place", (nothing, sum0, sum1, sum2, sum3, sum4, sum5, sum6, sum7) == (0, 0, 1, 12, 123, 1234, 12345, 123456, 1234567))
        .And("the last set is right", _inputs.Last == 1234567)
        .And("a set has no output", new[] { set0, set1, set2, set3, set4, set5, set6, set7 }.All(set => set == default));

    [Fact]
    public Task AnAsynchronousBehaviorTakesEveryNumberOfInputs() => Bdd.Scenario()
        .ManualProcess(Summing).Via(DirectDriver.Of(_inputs), TestContext.Current.CancellationToken)
        .Given("0", Clerk, SetAsync0).And("1", Clerk, SetAsync1, 1).And("2", Clerk, SetAsync2, 1, 2)
        .And("3", Clerk, SetAsync3, 1, 2, 3).And("4", Clerk, SetAsync4, 1, 2, 3, 4).And("5", Clerk, SetAsync5, 1, 2, 3, 4, 5)
        .And("6", Clerk, SetAsync6, 1, 2, 3, 4, 5, 6).And("7", Clerk, SetAsync7, 1, 2, 3, 4, 5, 6, 7)
        .When("0", Clerk, DigitsAsync0, out var sum0).And("1", Clerk, DigitsAsync1, 1, out var sum1)
        .And("2", Clerk, DigitsAsync2, 1, 2, out var sum2).And("3", Clerk, DigitsAsync3, 1, 2, 3, out var sum3)
        .And("4", Clerk, DigitsAsync4, 1, 2, 3, 4, out var sum4).And("5", Clerk, DigitsAsync5, 1, 2, 3, 4, 5, out var sum5)
        .And("6", Clerk, DigitsAsync6, 1, 2, 3, 4, 5, 6, out var sum6).And("7", Clerk, DigitsAsync7, 1, 2, 3, 4, 5, 6, 7, out var sum7)
        .Then("every input is in its place", (sum0, sum1, sum2, sum3, sum4, sum5, sum6, sum7) == (0, 1, 12, 123, 1234, 12345, 123456, 1234567))
        .And("the last set is right", _inputs.Last == 1234567);

    [Fact]
    public Task ABehaviorReturningAValueTaskTakesEveryNumberOfInputs() => Bdd.Scenario()
        .ManualProcess(Summing).Via(DirectDriver.Of(_inputs), TestContext.Current.CancellationToken)
        .Given("0", Clerk, SetValueTask0).And("1", Clerk, SetValueTask1, 1).And("2", Clerk, SetValueTask2, 1, 2)
        .And("3", Clerk, SetValueTask3, 1, 2, 3).And("4", Clerk, SetValueTask4, 1, 2, 3, 4).And("5", Clerk, SetValueTask5, 1, 2, 3, 4, 5)
        .And("6", Clerk, SetValueTask6, 1, 2, 3, 4, 5, 6).And("7", Clerk, SetValueTask7, 1, 2, 3, 4, 5, 6, 7)
        .When("0", Clerk, DigitsValueTask0, out var sum0).And("1", Clerk, DigitsValueTask1, 1, out var sum1)
        .And("2", Clerk, DigitsValueTask2, 1, 2, out var sum2).And("3", Clerk, DigitsValueTask3, 1, 2, 3, out var sum3)
        .And("4", Clerk, DigitsValueTask4, 1, 2, 3, 4, out var sum4).And("5", Clerk, DigitsValueTask5, 1, 2, 3, 4, 5, out var sum5)
        .And("6", Clerk, DigitsValueTask6, 1, 2, 3, 4, 5, 6, out var sum6).And("7", Clerk, DigitsValueTask7, 1, 2, 3, 4, 5, 6, 7, out var sum7)
        .Then("every input is in its place", (sum0, sum1, sum2, sum3, sum4, sum5, sum6, sum7) == (0, 1, 12, 123, 1234, 12345, 123456, 1234567))
        .And("the last set is right", _inputs.Last == 1234567);

    [Fact]
    public Task TheWhenOfARuleTakesEveryNumberOfInputs() => Bdd.Scenario()
        .Rule(Rule2).Via(DirectDriver.Of(_inputs), TestContext.Current.CancellationToken)
        .When("2", 1, 2, out var sum2)
        .Then("2", sum2 == 12)
        .When("2 again", 1, 2)
        .Then("no error", true)
        .And("3 to 7", AllSums(_inputs) == (123, 1234, 12345, 123456, 1234567));

    private static (int, int, int, int, int) AllSums(Inputs inputs)
    {
        int sum3 = 0, sum4 = 0, sum5 = 0, sum6 = 0, sum7 = 0;
        _ = (Task)Bdd.Scenario().Rule(Rule3).On(inputs).When("3", 1, 2, 3, out sum3).Then("3", true).When("3", 1, 2, 3).Then("3", true);
        _ = (Task)Bdd.Scenario().Rule(Rule4).On(inputs).When("4", 1, 2, 3, 4, out sum4).Then("4", true).When("4", 1, 2, 3, 4).Then("4", true);
        _ = (Task)Bdd.Scenario().Rule(Rule5).Via(DirectDriver.Of(inputs), TestContext.Current.CancellationToken).When("5", 1, 2, 3, 4, 5, out sum5).Then("5", true).When("5", 1, 2, 3, 4, 5).Then("5", true);
        _ = (Task)Bdd.Scenario().Rule(Rule6).Via(DirectDriver.Of(inputs), TestContext.Current.CancellationToken).When("6", 1, 2, 3, 4, 5, 6, out sum6).Then("6", true).When("6", 1, 2, 3, 4, 5, 6).Then("6", true);
        _ = (Task)Bdd.Scenario().Rule(Rule7).On(inputs).When("7", 1, 2, 3, 4, 5, 6, 7, out sum7).Then("7", true).When("7", 1, 2, 3, 4, 5, 6, 7).Then("7", true);
        return (sum3, sum4, sum5, sum6, sum7);
    }
}
