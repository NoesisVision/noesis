using MyCompany.ECommerce.Sales.Time;
using NodaTime;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>
/// The clock of the specs: it stands still at the start of <see cref="Sample.Today"/> until a
/// scenario sets the time or lets time pass.
/// </summary>
internal sealed class TestClock : Clock
{
    private Instant _now = Sample.Today;

    public Instant Now() => _now;

    public void Set(Instant now) => _now = now;

    public void MoveForward(Duration time) => _now += time;
}

/// <summary>
/// Time as a scenario run Via a driver sees it: the clock of the application, which only
/// behaviors reach. Only the application service level runs them, from the DI container.
/// </summary>
internal static class TimeBehaviors
{
    public static readonly Behavior<Instant, Nothing> TimeIs =
        Bdd.Behavior((TestClock clock, Instant now) => clock.Set(now));

    public static readonly Behavior<Duration, Nothing> TimePasses =
        Bdd.Behavior((TestClock clock, Duration time) => clock.MoveForward(time));
}
