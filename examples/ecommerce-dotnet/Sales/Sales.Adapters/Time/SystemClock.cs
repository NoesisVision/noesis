using MyCompany.ECommerce.Sales.Time;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Adapters.Time;

[OutAdapter]
public class SystemClock : Clock
{
    public DateTime Now => throw new NotImplementedException();
}
