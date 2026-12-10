using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Time;

[OutAdapter]
public class SystemClock : Clock
{
    public DateTime Now() => throw new NotImplementedException();
}
