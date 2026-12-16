using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Time;

[Layer("Adapters")]
[OutAdapter]
public class SystemClock : Clock
{
    public DateTime Now() => throw new NotImplementedException();
}
