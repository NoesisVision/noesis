using static NoesisVision.BddToolkit.Tests.AccountBehaviors;

namespace NoesisVision.BddToolkit.Tests;

/// <summary>A step runs on the calling thread unless the caller has a synchronization context or a task scheduler.</summary>
public sealed class WaitTests
{
    private static readonly Rule<int, int> BalanceNeverGoesBelowZero = Bdd.Rule(RuleKind.Validation).For(Withdraw);
    private static readonly AsyncLocal<string> Holder = new();
    private static readonly TimeSpan Deadlock = TimeSpan.FromSeconds(10);

    private readonly Account _account = new();

    [Fact]
    public void XunitRunsATestWithoutASynchronizationContext() =>
        Assert.Null(SynchronizationContext.Current);

    [Fact]
    public Task AValueAStepSetsSynchronouslyFlowsOnToTheNextStep() => Bdd.Scenario()
        .Rule(BalanceNeverGoesBelowZero).On(_account)
        .Given("the holder is Ann", () => Holder.Value = "Ann")
        .When("the holder withdraws nothing", 0)
        .Then("the holder is still Ann", () => Assert.Equal("Ann", Holder.Value));

    // An async method restores the values of its caller when it returns, so drivers cannot rely on it.
    [Fact]
    public Task AValueAnAsynchronousStepSetsDoesNotFlowOn() => Bdd.Scenario()
        .Rule(BalanceNeverGoesBelowZero).On(_account)
        .Given("the holder is Bob", async () =>
        {
            Holder.Value = "Bob";
            await Task.Yield();
        })
        .When("the holder withdraws nothing", 0)
        .Then("the holder is not known", () => Assert.Null(Holder.Value));

    [Fact]
    public Task AStepUnderABlockedSynchronizationContextDoesNotDeadlock() =>
        Task.Run(() =>
        {
            SynchronizationContext.SetSynchronizationContext(new NeverRunning());
            try
            {
                YieldingScenario();
            }
            finally
            {
                SynchronizationContext.SetSynchronizationContext(null);
            }
        }, TestContext.Current.CancellationToken).WaitAsync(Deadlock, TestContext.Current.CancellationToken);

    [Fact]
    public Task AStepUnderABlockedTaskSchedulerDoesNotDeadlock()
    {
        var exclusive = new ConcurrentExclusiveSchedulerPair().ExclusiveScheduler;
        return Task.Factory
            .StartNew(YieldingScenario, TestContext.Current.CancellationToken, TaskCreationOptions.None, exclusive)
            .WaitAsync(Deadlock, TestContext.Current.CancellationToken);
    }

    // Waited for on the caller's thread, the continuation after the yield would be posted to the
    // caller, which is blocked in the wait.
    private void YieldingScenario() => _ = (Task)Bdd.Scenario()
        .Rule(BalanceNeverGoesBelowZero).On(_account)
        .Given("a step that yields", async () => await Task.Yield())
        .When("the holder withdraws nothing", 0)
        .Then("the balance is zero", _account.GetBalance() == 0);

    // A context whose thread is blocked in the wait: what it is posted never runs.
    private sealed class NeverRunning : SynchronizationContext
    {
        public override void Post(SendOrPostCallback callback, object? state)
        {
        }
    }
}
