using MyCompany.ECommerce.Sales.Time;

namespace MyCompany.ECommerce.Sales.Specs.Support;

internal sealed class FixedClock : Clock
{
    public DateTime Now() => Sample.Today;
}
