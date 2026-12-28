using MyCompany.ECommerce.Sales.Time;
using NodaTime;

namespace MyCompany.ECommerce.Sales.Specs.Support;

internal sealed class TestClock : Clock
{
    private Instant _now = Sample.Today;

    public Instant Now() => _now;

    public void Set(Instant now) => _now = now;

    public void MoveForward(Duration time) => _now += time;
}

internal static class TimeBehaviors
{
    public static readonly Behavior<Instant, Nothing> TimeIs =
        Bdd.Behavior((TestClock clock, Instant now) => clock.Set(now));

    public static readonly Behavior<Duration, Nothing> TimePasses =
        Bdd.Behavior((TestClock clock, Duration time) => clock.MoveForward(time));
}
