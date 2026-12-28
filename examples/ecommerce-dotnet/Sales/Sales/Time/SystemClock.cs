using NodaTime;

namespace MyCompany.ECommerce.Sales.Time;

[Layer("Adapters")]
[OutAdapter]
internal sealed class SystemClock : Clock
{
    public Instant Now() => NodaTime.SystemClock.Instance.GetCurrentInstant();
}
