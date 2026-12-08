using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Time;

[Provider]
public interface Clock
{
    DateTime Now { get; }
}