using NodaTime;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Time;

/// <summary>
/// Tells the time of the system in microseconds. PostgreSQL keeps no more, so an instant comes back from the database
/// as it was saved.
/// </summary>
[TechnicalService]
public sealed class SystemClock : Clock
{
    private const long TicksPerMicrosecond = NodaConstants.NanosecondsPerMicrosecond / NodaConstants.NanosecondsPerTick;

    public Instant Now() => InMicroseconds(NodaTime.SystemClock.Instance.GetCurrentInstant());

    private static Instant InMicroseconds(Instant instant) =>
        Instant.FromUnixTimeTicks(instant.ToUnixTimeTicks() / TicksPerMicrosecond * TicksPerMicrosecond);
}
