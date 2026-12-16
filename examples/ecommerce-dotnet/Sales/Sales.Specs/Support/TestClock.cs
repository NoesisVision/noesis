using MyCompany.ECommerce.Sales.Time;
using NoesisVision.BddToolkit;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>
/// The clock of the specs: it stands still at the start of <see cref="Sample.Today"/> until a
/// scenario sets the time or lets time pass.
/// </summary>
public sealed class TestClock : Clock
{
    private DateTime _now = Sample.Today;

    public DateTime Now() => _now;

    public void Set(DateTime now) => _now = now;

    public void MoveForward(TimeSpan time) => _now += time;
}

/// <summary>
/// Time as a scenario run Via a driver sees it: the clock of the application, which only
/// behaviors reach. Only the application service level runs them, from the DI container.
/// </summary>
public static class TimeBehaviors
{
    public static readonly Behavior<DateTime, Nothing> TimeIs =
        Bdd.Behavior((TestClock clock, DateTime now) => clock.Set(now));

    public static readonly Behavior<TimeSpan, Nothing> TimePasses =
        Bdd.Behavior((TestClock clock, TimeSpan time) => clock.MoveForward(time));
}
