using MyCompany.ECommerce.Sales.Time;

namespace MyCompany.ECommerce.Sales.Adapters.Time;

public class SystemClock : Clock
{
    public DateTime Now => throw new NotImplementedException();
}
